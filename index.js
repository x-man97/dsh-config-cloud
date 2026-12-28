import { AppError, toFailure } from './lib/errors.js'
import {
  loadBase,
  loadConfig,
  profileContext,
  credentialRefForProfile,
  saveBase,
  saveConfig,
  ensureDevice,
} from './lib/config.js'
import { WebDavClient, normalizeVaultSettings, vaultIdFor } from './lib/webdav.js'
import { syncProfilePatch } from './lib/engine.js'

export const inject = ['connection', 'credentials']

const CHANNEL = '/dsh-config-cloud'
const VERSION = '0.1.1'
const SPACE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

const CAPABILITIES = {
  backends: [
    { id: 'webdav', available: true },
    { id: 'git', available: false },
    { id: 's3', available: false },
    { id: 'gist', available: false },
  ],
  resources: {
    profile: true,
    skills: false,
    instructions: false,
    pluginData: false,
    credentials: false,
  },
  triggers: {
    startup: true,
    periodic: true,
    exit: false,
    restart: false,
  },
  conflictModes: ['ask'],
  autoApply: false,
  privateCheck: true,
  profileScope: 'current',
}

function asObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function hasBoolean(value) {
  return typeof value === 'boolean'
}

export function apply(ctx) {
  const launchedProfile = typeof ctx.get === 'function' ? ctx.get('profileContext') : undefined
  const context = profileContext(process.env, launchedProfile)
  const credentialRef = credentialRefForProfile(context.profile)
  let startupTimer = null
  let intervalTimer = null
  let operation = Promise.resolve()

  function serialized(task) {
    const result = operation.then(task, task)
    operation = result.then(() => undefined, () => undefined)
    return result
  }

  async function readStoredPassword() {
    const hit = await ctx.credentials.resolve(credentialRef)
    return hit?.value ?? ''
  }

  async function passwordConfigured() {
    const info = await ctx.credentials.describe(credentialRef)
    return info.configured === true
  }

  function makeClient(config, password, signal) {
    return new WebDavClient({
      url: config.vault.url,
      remoteDir: config.vault.remoteDir,
      username: config.vault.username,
      password,
      signal,
    })
  }

  function sameTargetWritePassword(config, normalizedUrl, username) {
    if (!config.vault.url) return false
    try {
      const old = normalizeVaultSettings({ url: config.vault.url, remoteDir: config.vault.remoteDir })
      return old.url.replace(/\/+$/, '') !== normalizedUrl.replace(/\/+$/, '')
        || (config.vault.username ?? '') !== username
    } catch {
      return true
    }
  }

  async function stateResponse() {
    const config = await loadConfig(context)
    const hasPassword = await passwordConfigured()
    const connected = config.vault.connected === true
    let status = 'unconfigured'
    if (connected) {
      if (!config.mapping.enabled || !config.content.profile) status = 'paused'
      else if (config.lastSync.status === 'conflict') status = 'conflict'
      else if (config.lastSync.status === 'remote-pending') status = 'remote-pending'
      else if (config.lastSync.status === 'error') status = 'error'
      else if (config.lastSync.status === 'success') status = 'synced'
      else status = 'connected'
    }
    return {
      plugin: { name: 'dsh-config-cloud', version: VERSION },
      profile: { name: context.profile },
      config,
      passwordConfigured: hasPassword,
      status,
      capabilities: CAPABILITIES,
    }
  }

  function clearTimers() {
    if (startupTimer !== null) {
      clearTimeout(startupTimer)
      startupTimer = null
    }
    if (intervalTimer !== null) {
      clearInterval(intervalTimer)
      intervalTimer = null
    }
  }

  function scheduleKey(config) {
    return JSON.stringify({
      connected: config.vault.connected,
      enabled: config.mapping.enabled,
      content: config.content.profile,
      startup: config.triggers.startup,
      periodic: config.triggers.periodic,
      interval: config.triggers.intervalMinutes,
    })
  }

  let timerKey = null

  async function rescheduleAutoSync({ includeStartup = false } = {}) {
    const config = await loadConfig(context)
    const key = scheduleKey(config)
    const runnable = config.vault.connected && config.mapping.enabled && config.content.profile
    if (runnable && config.triggers.periodic) {
      if (timerKey === key && intervalTimer !== null) return
    }
    clearTimers()
    timerKey = null
    if (!runnable) return
    timerKey = key
    if (includeStartup && config.triggers.startup) {
      startupTimer = setTimeout(() => {
        startupTimer = null
        void queueAutoSync('startup')
      }, 1500)
      startupTimer.unref?.()
    }
    if (config.triggers.periodic) {
      intervalTimer = setInterval(() => {
        void queueAutoSync('periodic')
      }, config.triggers.intervalMinutes * 60 * 1000)
      intervalTimer.unref?.()
    }
  }

  function queueAutoSync(source) {
    return serialized(() => syncInternal({
      applyRemote: false,
      resolution: null,
      source,
      signal: undefined,
    })).catch(() => undefined)
  }

  async function recordSync(config, outcome, source) {
    const at = new Date().toISOString()
    if (outcome.status === 'remote-pending') {
      config.lastSync = { at, status: 'remote-pending', messageCode: 'sync/remote-pending', source, action: 'pending' }
      config.pending.remote = {
        localHash: outcome.localHash,
        remoteHash: outcome.remoteHash,
        at,
      }
      config.pending.conflict = null
    } else if (outcome.status === 'conflict') {
      config.lastSync = { at, status: 'conflict', messageCode: 'sync/conflict', source, action: 'conflict' }
      config.pending.remote = null
      config.pending.conflict = {
        localHash: outcome.localHash,
        remoteHash: outcome.remoteHash,
        remoteMissing: outcome.remoteMissing === true,
        at,
      }
    } else {
      config.lastSync = { at, status: 'success', messageCode: null, source, action: outcome.action ?? null }
      config.pending.remote = null
      config.pending.conflict = null
    }
    return saveConfig(context, config)
  }

  async function recordSyncError(config, error, source) {
    config.lastSync = {
      at: new Date().toISOString(),
      status: 'error',
      messageCode: error instanceof AppError ? error.code : 'internal',
      source,
      action: null,
    }
    await saveConfig(context, config)
  }

  async function syncInternal({ applyRemote = false, resolution = null, source = 'manual', signal }) {
    const config = await loadConfig(context)
    const device = await ensureDevice(context)
    try {
      const password = await readStoredPassword()
      const client = makeClient(config, password, signal)
      const outcome = await syncProfilePatch(client, {
        context,
        config,
        deviceId: device.id,
        applyRemote,
        resolution,
        signal,
      })
      await recordSync(config, outcome, source)
      return { outcome, state: await stateResponse() }
    } catch (error) {
      if (config.vault.connected) await recordSyncError(config, error, source)
      throw error
    }
  }

  async function savePatch(patchInput) {
    const patch = asObject(patchInput)
    const config = await loadConfig(context)
    const beforeKey = scheduleKey(config)
    let resetBase = false
    if (patch.mapping !== undefined) {
      const mapping = asObject(patch.mapping)
      if (hasBoolean(mapping.enabled)) config.mapping.enabled = mapping.enabled
      if (mapping.spaceId !== undefined) {
        if (typeof mapping.spaceId !== 'string' || !SPACE_ID.test(mapping.spaceId)) {
          throw new AppError('config/invalid-space-id', 'The space name must use letters, digits, dots, underscores, or hyphens')
        }
        if (mapping.spaceId !== config.mapping.spaceId) {
          config.mapping.spaceId = mapping.spaceId
          resetBase = true
        }
      }
    }
    if (patch.content !== undefined) {
      const content = asObject(patch.content)
      for (const [name, value] of Object.entries(content)) {
        if (name !== 'profile') {
          if (value === true) throw new AppError('feature/not-supported', `Syncing ${name} is not implemented in this preview`)
          if (name in config.content && hasBoolean(value)) config.content[name] = false
          continue
        }
        if (!hasBoolean(value)) throw new AppError('config/invalid-value', 'profile must be a boolean')
        config.content.profile = value
      }
    }
    if (patch.triggers !== undefined) {
      const triggers = asObject(patch.triggers)
      for (const [name, value] of Object.entries(triggers)) {
        if (name === 'exit' || name === 'restart') {
          if (value === true) throw new AppError('feature/not-supported', 'Exit and restart helpers are not implemented in this preview')
          if (hasBoolean(value)) config.triggers[name] = false
          continue
        }
        if (name === 'intervalMinutes') {
          if (!Number.isInteger(value) || value < 1 || value > 1440) {
            throw new AppError('config/invalid-interval', 'The interval must be a whole number of minutes from 1 to 1440')
          }
          config.triggers.intervalMinutes = value
          continue
        }
        if (name !== 'startup' && name !== 'periodic') {
          throw new AppError('config/invalid-value', `Unknown trigger ${name}`)
        }
        if (!hasBoolean(value)) throw new AppError('config/invalid-value', `${name} must be a boolean`)
        config.triggers[name] = value
      }
    }
    if (patch.conflictMode !== undefined) {
      if (patch.conflictMode !== 'ask') {
        throw new AppError('feature/not-supported', 'Conflict choices other than asking are not implemented in this preview')
      }
      config.conflictMode = 'ask'
    }
    if (patch.autoApply !== undefined) {
      const autoApply = asObject(patch.autoApply)
      for (const value of Object.values(autoApply)) {
        if (value === true) throw new AppError('feature/not-supported', 'Automatic remote application is not implemented in this preview')
      }
    }
    if (patch.credentials !== undefined) {
      const credentials = asObject(patch.credentials)
      if (credentials.enabled === true || credentials.riskAccepted === true) {
        throw new AppError('feature/not-supported', 'Credential syncing is not implemented in this preview')
      }
    }
    if (!config.mapping.enabled) {
      config.pending.remote = null
      config.pending.conflict = null
    }
    if (resetBase) {
      await saveBase(context, { resources: {} })
      config.pending.remote = null
      config.pending.conflict = null
      config.lastSync = { at: null, status: 'never', messageCode: null, source: null, action: null }
    }
    const saved = await saveConfig(context, config)
    await rescheduleAutoSync({ includeStartup: scheduleKey(saved) !== beforeKey && saved.triggers.startup && saved.vault.connected })
    return stateResponse()
  }

  async function connectVault(payloadInput, signal) {
    const payload = asObject(payloadInput)
    if (payload.backend !== undefined && payload.backend !== 'webdav') {
      throw new AppError('backend/not-supported', 'Only WebDAV is available in this preview')
    }
    const normalized = normalizeVaultSettings({ url: payload.url, remoteDir: payload.remoteDir })
    const username = typeof payload.username === 'string' ? payload.username : ''
    const suppliedPassword = typeof payload.password === 'string' && payload.password.length > 0 ? payload.password : null
    const config = await loadConfig(context)
    if (suppliedPassword === null && await passwordConfigured() && sameTargetWritePassword(config, normalized.url, username)) {
      throw new AppError('vault/password-required', 'Re-enter the WebDAV password for the new target')
    }
    const password = suppliedPassword ?? await readStoredPassword()
    const client = new WebDavClient({
      url: normalized.url,
      remoteDir: normalized.remoteDir.join('/'),
      username,
      password,
      signal,
    })
    const connected = await client.connect()
    const nextVaultId = vaultIdFor({ url: normalized.url, remoteDir: normalized.remoteDir.join('/') })
    const oldVaultId = config.vault.id
    if (suppliedPassword !== null) {
      await ctx.credentials.set(credentialRef, suppliedPassword)
    }
    config.vault = {
      backend: 'webdav',
      url: normalized.url,
      username,
      remoteDir: normalized.remoteDir.join('/'),
      connected: true,
      privacy: connected.privacy,
      privacyCheckedAt: new Date().toISOString(),
      id: nextVaultId,
    }
    if (oldVaultId !== nextVaultId) {
      await saveBase(context, { resources: {} })
      config.pending.remote = null
      config.pending.conflict = null
      config.lastSync = { at: null, status: 'never', messageCode: null, source: null, action: null }
    }
    await saveConfig(context, config)
    await rescheduleAutoSync({ includeStartup: true })
    return stateResponse()
  }

  async function disconnectVault() {
    const config = await loadConfig(context)
    config.vault.connected = false
    config.vault.privacy = 'unknown'
    config.pending.remote = null
    config.pending.conflict = null
    await saveConfig(context, config)
    await ctx.credentials.unset(credentialRef)
    await rescheduleAutoSync()
    return stateResponse()
  }

  async function checkPrivacy(signal) {
    const config = await loadConfig(context)
    if (!config.vault.connected || !config.vault.url) {
      throw new AppError('vault/not-configured', 'Connect a storage before checking its privacy')
    }
    const password = await readStoredPassword()
    const client = makeClient(config, password, signal)
    const result = await client.testConnection()
    config.vault.privacy = result.privacy
    config.vault.privacyCheckedAt = new Date().toISOString()
    await saveConfig(context, config)
    return stateResponse()
  }

  async function testConnection(payloadInput, signal) {
    const payload = asObject(payloadInput)
    if (payload.backend !== undefined && payload.backend !== 'webdav') {
      throw new AppError('backend/not-supported', 'Only WebDAV is available in this preview')
    }
    const normalized = normalizeVaultSettings({ url: payload.url, remoteDir: payload.remoteDir })
    const username = typeof payload.username === 'string' ? payload.username : ''
    const suppliedPassword = typeof payload.password === 'string' && payload.password.length > 0 ? payload.password : null
    const config = await loadConfig(context)
    if (suppliedPassword === null && await passwordConfigured() && sameTargetWritePassword(config, normalized.url, username)) {
      throw new AppError('vault/password-required', 'Re-enter the WebDAV password for the new target')
    }
    const password = suppliedPassword ?? await readStoredPassword()
    const client = new WebDavClient({
      url: normalized.url,
      remoteDir: normalized.remoteDir.join('/'),
      username,
      password,
      signal,
    })
    return client.testConnection()
  }

  async function resolveConflict(payloadInput, signal) {
    const payload = asObject(payloadInput)
    if (payload.choice !== 'local' && payload.choice !== 'remote') {
      throw new AppError('config/invalid-value', 'The conflict choice must be local or remote')
    }
    const config = await loadConfig(context)
    if (!config.pending.conflict) {
      throw new AppError('sync/no-conflict', 'There is no pending conflict to resolve')
    }
    if (payload.choice === 'remote' && config.pending.conflict.remoteMissing) {
      throw new AppError('sync/remote-missing', 'The remote patch no longer exists')
    }
    return syncInternal({ resolution: payload.choice, applyRemote: false, source: 'manual', signal })
  }

  async function handleEndpoint(endpoint, payload, signal) {
    switch (endpoint) {
      case 'state':
        return stateResponse()
      case 'save':
        return serialized(() => savePatch(asObject(payload).patch))
      case 'connect':
        return serialized(() => connectVault(payload, signal))
      case 'disconnect':
        return serialized(() => disconnectVault())
      case 'test-connection':
        return testConnection(payload, signal)
      case 'check-privacy':
        return serialized(() => checkPrivacy(signal))
      case 'sync':
        return serialized(async () => {
          const result = await syncInternal({
            applyRemote: asObject(payload).applyRemote === true,
            resolution: null,
            source: 'manual',
            signal,
          })
          return result.state
        })
      case 'resolve-conflict':
        return serialized(async () => {
          const result = await resolveConflict(payload, signal)
          return result.state
        })
      default:
        throw new AppError('rpc/unknown-endpoint', `Unknown endpoint ${endpoint}`)
    }
  }

  ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal, peer) => {
    if (peer.principal.kind !== 'owner') {
      return toFailure(new AppError('forbidden', 'Only the owner can manage sync settings'))
    }
    try {
      const value = await handleEndpoint(endpoint, payload, signal)
      return { ok: true, value }
    } catch (error) {
      return toFailure(error)
    }
  })

  ctx.effect(() => () => clearTimers(), 'dsh-config-cloud: auto sync timers')
  void rescheduleAutoSync({ includeStartup: true }).catch(() => undefined)
}

import { promises as fs } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { AppError } from './errors.js'

export const PLUGIN_NAME = 'dsh-config-cloud'
export const PROTOCOL = 'dsh-config-cloud'
export const PROTOCOL_VERSION = 1
export const RESOURCE_PROFILE_PATCH = 'profile.patch'

const SPACE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function safeProfileKey(profile) {
  const stem = profile.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._-]+|[._-]+$/g, '').slice(0, 40) || 'profile'
  return `${stem}-${sha256Hex(profile).slice(0, 8)}`
}

export function defaultSpaceId(profile) {
  const stem = profile.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return stem || `profile-${sha256Hex(profile).slice(0, 8)}`
}

function profileFromArgv(argv) {
  if (!Array.isArray(argv)) return null
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--profile') {
      const value = argv[index + 1]
      return typeof value === 'string' && value !== '' && !value.startsWith('-') ? value : null
    }
    if (arg.startsWith('--profile=')) {
      const value = arg.slice('--profile='.length)
      return value === '' ? null : value
    }
  }
  return null
}

/**
 * Resolve the profile this Host process is serving.
 *
 * A DSH-launched Host provides `ctx.profileContext`, which is the authoritative
 * snapshot of the current profile. The environment variables and argv parsing
 * remain as fallbacks for older runtimes and standalone tests.
 */
export function profileContext(env = process.env, runtime = null, argv = process.argv) {
  const launched = runtime && typeof runtime === 'object' ? runtime : null
  const runtimeName = typeof launched?.name === 'string' && launched.name !== '' ? launched.name : null
  const profile = runtimeName || env.DSH_PROFILE || profileFromArgv(argv) || 'default'
  const runtimeHome = typeof launched?.home === 'string' && launched.home !== '' ? launched.home : null
  const home = runtimeHome || env.DSH_HOME || path.join(os.homedir(), '.dsh')
  const runtimeDir = typeof launched?.dir === 'string' && launched.dir !== '' ? launched.dir : null
  const profileDir = runtimeDir || env.DSH_PROFILE_DIR || path.join(home, 'profiles', profile)
  const runtimePatch = typeof launched?.patchPath === 'string' && launched.patchPath !== '' ? launched.patchPath : null
  const root = path.join(home, PLUGIN_NAME)
  const profileKey = safeProfileKey(profile)
  const stateDir = path.join(root, 'profiles', profileKey)
  return {
    profile,
    home,
    profileDir,
    patchPath: runtimePatch || path.join(profileDir, 'cordis.patch.yml'),
    rootDir: root,
    stateDir,
    configPath: path.join(stateDir, 'config.json'),
    basePath: path.join(stateDir, 'base.json'),
    backupsDir: path.join(stateDir, 'backups'),
    devicePath: path.join(root, 'device.json'),
  }
}

export function credentialRefForProfile(profile) {
  return `DSH_CONFIG_CLOUD_WEBDAV_${sha256Hex(profile).slice(0, 12).toUpperCase()}`
}

export function defaultConfigFor(profile) {
  return {
    schemaVersion: 1,
    vault: {
      backend: 'webdav',
      url: '',
      username: '',
      remoteDir: 'personal',
      connected: false,
      privacy: 'unknown',
      privacyCheckedAt: null,
      id: null,
    },
    mapping: {
      spaceId: defaultSpaceId(profile),
      enabled: true,
    },
    content: {
      profile: true,
      skills: false,
      instructions: false,
      pluginData: false,
      credentials: false,
    },
    triggers: {
      startup: true,
      periodic: true,
      intervalMinutes: 15,
      exit: false,
      restart: false,
    },
    conflictMode: 'ask',
    autoApply: {
      online: false,
      install: false,
      restart: false,
    },
    credentials: {
      enabled: false,
      riskAccepted: false,
    },
    lastSync: {
      at: null,
      status: 'never',
      messageCode: null,
      source: null,
      action: null,
    },
    pending: {
      remote: null,
      conflict: null,
    },
  }
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

function text(value, fallback) {
  return typeof value === 'string' ? value : fallback
}

function nullableText(value) {
  return typeof value === 'string' ? value : null
}

function normalizeConfig(raw, profile) {
  const defaults = defaultConfigFor(profile)
  const input = object(raw)
  const vault = object(input.vault)
  const mapping = object(input.mapping)
  const content = object(input.content)
  const triggers = object(input.triggers)
  const autoApply = object(input.autoApply)
  const credentials = object(input.credentials)
  const lastSync = object(input.lastSync)
  const pending = object(input.pending)
  const spaceId = typeof mapping.spaceId === 'string' && SPACE_ID.test(mapping.spaceId)
    ? mapping.spaceId : defaults.mapping.spaceId
  const interval = Number.isInteger(triggers.intervalMinutes) && triggers.intervalMinutes >= 1 && triggers.intervalMinutes <= 1440
    ? triggers.intervalMinutes : defaults.triggers.intervalMinutes
  const lastStatus = ['never', 'success', 'remote-pending', 'conflict', 'error'].includes(lastSync.status)
    ? lastSync.status : 'never'
  return {
    schemaVersion: 1,
    vault: {
      backend: 'webdav',
      url: text(vault.url, defaults.vault.url),
      username: text(vault.username, defaults.vault.username),
      remoteDir: text(vault.remoteDir, defaults.vault.remoteDir),
      connected: bool(vault.connected, defaults.vault.connected),
      privacy: ['private', 'public', 'unknown'].includes(vault.privacy) ? vault.privacy : 'unknown',
      privacyCheckedAt: nullableText(vault.privacyCheckedAt),
      id: nullableText(vault.id),
    },
    mapping: {
      spaceId,
      enabled: bool(mapping.enabled, defaults.mapping.enabled),
    },
    content: {
      profile: bool(content.profile, defaults.content.profile),
      skills: bool(content.skills, defaults.content.skills),
      instructions: bool(content.instructions, defaults.content.instructions),
      pluginData: bool(content.pluginData, defaults.content.pluginData),
      credentials: bool(content.credentials, defaults.content.credentials),
    },
    triggers: {
      startup: bool(triggers.startup, defaults.triggers.startup),
      periodic: bool(triggers.periodic, defaults.triggers.periodic),
      intervalMinutes: interval,
      exit: bool(triggers.exit, defaults.triggers.exit),
      restart: bool(triggers.restart, defaults.triggers.restart),
    },
    conflictMode: 'ask',
    autoApply: {
      online: bool(autoApply.online, defaults.autoApply.online),
      install: bool(autoApply.install, defaults.autoApply.install),
      restart: bool(autoApply.restart, defaults.autoApply.restart),
    },
    credentials: {
      enabled: bool(credentials.enabled, defaults.credentials.enabled),
      riskAccepted: bool(credentials.riskAccepted, defaults.credentials.riskAccepted),
    },
    lastSync: {
      at: nullableText(lastSync.at),
      status: lastStatus,
      messageCode: nullableText(lastSync.messageCode),
      source: nullableText(lastSync.source),
      action: nullableText(lastSync.action),
    },
    pending: {
      remote: object(pending.remote).localHash === undefined ? null : pending.remote,
      conflict: object(pending.conflict).localHash === undefined ? null : pending.conflict,
    },
  }
}

async function readJson(file) {
  try {
    const raw = await fs.readFile(file, 'utf8')
    return JSON.parse(raw)
  } catch (error) {
    if (error && error.code === 'ENOENT') return undefined
    return { __corrupt: true }
  }
}

async function atomicWriteFile(file, data, mode = 0o600) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`
  try {
    await fs.writeFile(temporary, data, { mode })
    await fs.chmod(temporary, mode)
    await fs.rename(temporary, file)
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {})
    throw error
  }
}

export async function loadConfig(context) {
  const raw = await readJson(context.configPath)
  if (raw && raw.__corrupt) {
    const aside = `${context.configPath}.corrupt-${Date.now()}`
    await fs.rename(context.configPath, aside).catch(() => {})
    await fs.mkdir(context.stateDir, { recursive: true, mode: 0o700 })
    return defaultConfigFor(context.profile)
  }
  return normalizeConfig(raw, context.profile)
}

export async function saveConfig(context, config) {
  const normalized = normalizeConfig(config, context.profile)
  await atomicWriteFile(context.configPath, `${JSON.stringify(normalized, null, 2)}\n`)
  return normalized
}

export async function loadBase(context) {
  const raw = await readJson(context.basePath)
  const resources = object(raw?.resources)
  const normalizedResources = {}
  for (const [name, value] of Object.entries(resources)) {
    const entry = object(value)
    if (typeof entry.sha256 === 'string' && /^[a-f0-9]{64}$/.test(entry.sha256)) {
      normalizedResources[name] = { sha256: entry.sha256, updatedAt: nullableText(entry.updatedAt) }
    }
  }
  return { schemaVersion: 1, resources: normalizedResources }
}

export async function saveBase(context, base) {
  await atomicWriteFile(context.basePath, `${JSON.stringify({ schemaVersion: 1, resources: object(base.resources) }, null, 2)}\n`)
}

export async function ensureDevice(context) {
  const raw = await readJson(context.devicePath)
  if (raw && !raw.__corrupt && typeof raw.id === 'string' && raw.id.length > 0) return raw
  const device = {
    id: crypto.randomUUID(),
    name: text(raw?.name, os.hostname() || 'device'),
  }
  await atomicWriteFile(context.devicePath, `${JSON.stringify(device, null, 2)}\n`)
  return device
}

export async function readPatchFile(context) {
  try {
    return await fs.readFile(context.patchPath)
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new AppError('profile/patch-missing', 'The current profile has no cordis.patch.yml')
    }
    throw error
  }
}

export async function writePatchFile(context, bytes) {
  await fs.mkdir(context.backupsDir, { recursive: true, mode: 0o700 })
  try {
    const current = await fs.readFile(context.patchPath)
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').replace(/\.\d+Z$/, 'Z')
    await fs.writeFile(path.join(context.backupsDir, `cordis.patch.${stamp}.bak`), current, { mode: 0o600 })
    const backups = (await fs.readdir(context.backupsDir)).filter(name => name.startsWith('cordis.patch.')).sort()
    for (const old of backups.slice(0, Math.max(0, backups.length - 10))) {
      await fs.rm(path.join(context.backupsDir, old), { force: true }).catch(() => {})
    }
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  await atomicWriteFile(context.patchPath, bytes, 0o600)
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startWebDavFixture } from './webdav-fixture.mjs'
import { apply } from '../index.js'

function owner() {
  return { principal: { kind: 'owner' } }
}

test('host RPC keeps state profile-scoped and never exposes the WebDAV password', async () => {
  const fixture = await startWebDavFixture({ requireAuth: true })
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-config-cloud-host-'))
  const profileDir = path.join(home, 'profiles', 'work')
  await fs.mkdir(profileDir, { recursive: true })
  await fs.writeFile(
    path.join(profileDir, 'cordis.patch.yml'),
    '- insert:\n    - id: dsh-config-cloud\n      name: dsh-config-cloud\n# host test\n',
  )
  const oldEnv = {
    DSH_HOME: process.env.DSH_HOME,
    DSH_PROFILE: process.env.DSH_PROFILE,
    DSH_PROFILE_DIR: process.env.DSH_PROFILE_DIR,
  }
  process.env.DSH_HOME = home
  delete process.env.DSH_PROFILE
  delete process.env.DSH_PROFILE_DIR
  const secrets = new Map()
  let handler
  const cleanups = []
  const ctx = {
    get(name) {
      if (name !== 'profileContext') return undefined
      return {
        name: 'work',
        home,
        dir: profileDir,
        patchPath: path.join(profileDir, 'cordis.patch.yml'),
      }
    },
    credentials: {
      async resolve(ref) {
        return secrets.has(ref) ? { value: secrets.get(ref), source: 'test' } : undefined
      },
      async describe(ref) {
        return { configured: secrets.has(ref), writable: true }
      },
      async set(ref, value) {
        secrets.set(ref, value)
      },
      async unset(ref) {
        secrets.delete(ref)
      },
    },
    connection: {
      rpc: {
        handle(channel, registered) {
          assert.equal(channel, '/dsh-config-cloud')
          handler = registered
          return async () => {}
        },
      },
    },
    effect(fn) {
      const cleanup = fn()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
  }
  try {
    apply(ctx)
    assert.equal(typeof handler, 'function')
    const call = async (endpoint, payload = {}, peer = owner()) => {
      const result = await handler(endpoint, payload, new AbortController().signal, peer)
      assert.equal(result.ok, true, JSON.stringify(result))
      return result.value
    }

    const initial = await call('state')
    assert.equal(initial.profile.name, 'work')
    assert.equal(initial.status, 'unconfigured')
    assert.equal(initial.capabilities.profileScope, 'current')
    assert.equal(initial.config.mapping.spaceId, 'work')

    // Disable timers before connecting so this test is deterministic.
    await call('save', { patch: { triggers: { startup: false, periodic: false } } })
    const connected = await call('connect', {
      backend: 'webdav',
      url: fixture.baseUrl,
      username: 'alice',
      password: 'secret',
      remoteDir: 'personal',
    })
    assert.equal(connected.status, 'connected')
    assert.equal(connected.config.vault.connected, true)
    assert.equal(connected.config.vault.privacy, 'private')
    assert.equal(connected.passwordConfigured, true)
    assert.equal(JSON.stringify(connected).includes('secret'), false)
    assert.equal(secrets.size, 1)

    const synced = await call('sync', { applyRemote: false })
    assert.equal(synced.status, 'synced')
    assert.equal(synced.config.lastSync.status, 'success')
    assert.equal(synced.config.lastSync.action, 'push')

    const refreshed = await call('check-privacy')
    assert.equal(refreshed.config.vault.privacy, 'private')
    assert.ok(refreshed.config.vault.privacyCheckedAt)

    const changedTarget = await handler('test-connection', {
      backend: 'webdav',
      url: fixture.baseUrl,
      username: 'bob',
      remoteDir: 'personal',
    }, new AbortController().signal, owner())
    assert.equal(changedTarget.ok, false)
    assert.equal(changedTarget.error.code, 'vault/password-required')

    const nonOwner = await handler('state', {}, new AbortController().signal, { principal: { kind: 'viewer' } })
    assert.equal(nonOwner.ok, false)
    assert.equal(nonOwner.error.code, 'forbidden')

    const statePath = path.join(home, 'dsh-config-cloud', 'profiles')
    const entries = await fs.readdir(statePath)
    assert.equal(entries.length, 1)

    const disconnected = await call('disconnect')
    assert.equal(disconnected.config.vault.connected, false)
    assert.equal(disconnected.passwordConfigured, false)
    assert.equal(secrets.size, 0)
  } finally {
    for (const cleanup of cleanups.reverse()) cleanup()
    for (const [name, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
    await fixture.close()
    await fs.rm(home, { recursive: true, force: true })
  }
})

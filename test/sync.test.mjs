import { test } from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Buffer } from 'node:buffer'
import { startWebDavFixture } from './webdav-fixture.mjs'
import { defaultConfigFor, profileContext, sha256Hex } from '../lib/config.js'
import { syncProfilePatch } from '../lib/engine.js'
import { WebDavClient, normalizeVaultSettings, vaultIdFor } from '../lib/webdav.js'

const PATCH_HEADER = '- insert:\n    - id: dsh-config-cloud\n      name: dsh-config-cloud\n'

function patchWith(suffix) {
  return `${PATCH_HEADER}# ${suffix}\n`
}

async function fixtureContext() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-config-cloud-test-'))
  const profileDir = path.join(home, 'profiles', 'work')
  await fs.mkdir(profileDir, { recursive: true })
  const context = profileContext({
    DSH_HOME: home,
    DSH_PROFILE: 'work',
    DSH_PROFILE_DIR: profileDir,
  })
  return { home, context }
}

async function connect(client, fixture) {
  const result = await client.connect()
  return result.privacy
}

async function remoteReplace(client, spaceId, content) {
  const remote = await client.getManifest(spaceId)
  assert.ok(remote)
  const bytes = Buffer.from(content)
  const hash = sha256Hex(bytes)
  await client.putBlob(spaceId, hash, bytes)
  const manifest = structuredClone(remote.manifest)
  manifest.generation = (manifest.generation ?? 0) + 1
  manifest.resources['profile.patch'] = {
    kind: 'profile.patch',
    format: 'yaml-v1',
    sha256: hash,
    size: bytes.length,
    state: 'active',
    updatedAt: new Date().toISOString(),
    updatedBy: 'other-device',
  }
  await client.putManifest(spaceId, manifest, remote.etag)
  return hash
}

test('validates vault URLs and relative remote directories', () => {
  assert.throws(() => normalizeVaultSettings({ url: 'https://alice:secret@example.com/dsh', remoteDir: 'personal' }), /credentials/i)
  assert.throws(() => normalizeVaultSettings({ url: 'https://example.com/dsh', remoteDir: '../other' }), /relative/i)
  const normalized = normalizeVaultSettings({ url: 'https://example.com/dsh/', remoteDir: 'personal/sub' })
  assert.equal(normalized.remoteDir.join('/'), 'personal/sub')
})

test('WebDAV fixture supports auth, private detection, and connection', async () => {
  const fixture = await startWebDavFixture({ requireAuth: true })
  try {
    const privateVault = new WebDavClient({
      url: fixture.baseUrl,
      remoteDir: 'personal',
      username: 'alice',
      password: 'secret',
    })
    assert.equal(await connect(privateVault, fixture), 'private')

    const publicFixture = await startWebDavFixture({ requireAuth: false })
    try {
      const publicVault = new WebDavClient({
        url: publicFixture.baseUrl,
        remoteDir: 'personal',
        username: 'alice',
        password: 'secret',
      })
      assert.equal(await connect(publicVault, publicFixture), 'public')
    } finally {
      await publicFixture.close()
    }

    const badPassword = new WebDavClient({
      url: fixture.baseUrl,
      remoteDir: 'personal',
      username: 'alice',
      password: 'wrong',
    })
    await assert.rejects(() => badPassword.testConnection(), error => error.code === 'vault/auth-failed')
  } finally {
    await fixture.close()
  }
})

test('sync push, remote pending, pull, conflict, and local resolution', async () => {
  const fixture = await startWebDavFixture({ requireAuth: true })
  const { home, context } = await fixtureContext()
  try {
    const baseUrl = fixture.baseUrl
    const client = new WebDavClient({
      url: baseUrl,
      remoteDir: 'personal',
      username: 'alice',
      password: 'secret',
    })
    assert.equal((await client.connect()).privacy, 'private')
    const config = defaultConfigFor('work')
    config.vault = {
      ...config.vault,
      url: baseUrl,
      username: 'alice',
      remoteDir: 'personal',
      connected: true,
      privacy: 'private',
      id: vaultIdFor({ url: baseUrl, remoteDir: 'personal' }),
    }
    config.mapping.spaceId = 'work'
    config.mapping.enabled = true
    config.content.profile = true
    const local = patchWith('local first')
    await fs.writeFile(context.patchPath, local)

    // First sync creates the remote manifest and blob from this profile.
    const first = await syncProfilePatch(client, { context, config, deviceId: 'device-a' })
    assert.equal(first.status, 'success')
    assert.equal(first.action, 'push')
    let remote = await client.getManifest('work')
    assert.equal(remote.manifest.generation, 1)
    assert.equal(remote.manifest.resources['profile.patch'].sha256, sha256Hex(Buffer.from(local)))
    assert.equal((await client.getBlob('work', sha256Hex(Buffer.from(local)))).toString(), local)

    // A remote change is reported but not applied unless the caller asks for it.
    const remoteContent = patchWith('remote second')
    await remoteReplace(client, 'work', remoteContent)
    const pending = await syncProfilePatch(client, { context, config, deviceId: 'device-a' })
    assert.equal(pending.status, 'remote-pending')
    assert.equal(await fs.readFile(context.patchPath, 'utf8'), local)

    const pulled = await syncProfilePatch(client, { context, config, deviceId: 'device-a', applyRemote: true })
    assert.equal(pulled.status, 'success')
    assert.equal(pulled.action, 'pull')
    assert.equal(await fs.readFile(context.patchPath, 'utf8'), remoteContent)

    // Both sides changed: conflict; local resolution pushes the local side.
    const localConflict = patchWith('local conflict')
    const remoteConflict = patchWith('remote conflict')
    await fs.writeFile(context.patchPath, localConflict)
    await remoteReplace(client, 'work', remoteConflict)
    const conflict = await syncProfilePatch(client, { context, config, deviceId: 'device-a' })
    assert.equal(conflict.status, 'conflict')
    assert.equal(conflict.remoteMissing, false)
    assert.equal(await fs.readFile(context.patchPath, 'utf8'), localConflict)

    const resolved = await syncProfilePatch(client, { context, config, deviceId: 'device-a', resolution: 'local' })
    assert.equal(resolved.status, 'success')
    assert.equal(resolved.action, 'push')
    remote = await client.getManifest('work')
    assert.equal(remote.manifest.resources['profile.patch'].sha256, sha256Hex(Buffer.from(localConflict)))
    assert.equal(await fs.readFile(context.patchPath, 'utf8'), localConflict)

    // A remote patch without our own row must never replace the local patch.
    const unsafe = '- insert:\n    - id: something-else\n      name: something-else\n'
    await fs.writeFile(context.patchPath, patchWith('local safe'))
    await syncProfilePatch(client, { context, config, deviceId: 'device-a' })
    await remoteReplace(client, 'work', unsafe)
    await assert.rejects(
      () => syncProfilePatch(client, { context, config, deviceId: 'device-a', applyRemote: true }),
      error => error.code === 'sync/unsafe-remote-patch',
    )
    assert.equal(await fs.readFile(context.patchPath, 'utf8'), patchWith('local safe'))
  } finally {
    await fixture.close()
    await fs.rm(home, { recursive: true, force: true })
  }
})

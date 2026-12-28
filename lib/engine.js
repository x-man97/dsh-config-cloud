import { Buffer } from 'node:buffer'
import { AppError } from './errors.js'
import {
  PROTOCOL,
  PROTOCOL_VERSION,
  RESOURCE_PROFILE_PATCH,
  loadBase,
  readPatchFile,
  saveBase,
  sha256Hex,
  writePatchFile,
} from './config.js'

const MAX_PATCH_BYTES = 4 * 1024 * 1024

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validateManifest(manifest, spaceId, vaultId) {
  if (!isObject(manifest)) throw new AppError('sync/invalid-manifest', 'The remote manifest is not an object')
  if (manifest.protocol !== PROTOCOL || manifest.version !== PROTOCOL_VERSION) {
    throw new AppError('sync/unsupported-manifest', 'The remote manifest uses an unsupported protocol version')
  }
  if (manifest.spaceId !== spaceId) {
    throw new AppError('sync/invalid-manifest', 'The remote manifest belongs to a different space')
  }
  if (vaultId !== undefined && vaultId !== null && manifest.vaultId !== undefined && manifest.vaultId !== vaultId) {
    throw new AppError('sync/invalid-manifest', 'The remote manifest belongs to a different vault')
  }
  if (manifest.resources !== undefined && !isObject(manifest.resources)) {
    throw new AppError('sync/invalid-manifest', 'The remote manifest resources are invalid')
  }
  const entry = manifest.resources?.[RESOURCE_PROFILE_PATCH]
  if (entry !== undefined) {
    if (!isObject(entry) || entry.kind !== 'profile.patch') {
      throw new AppError('sync/invalid-manifest', 'The remote profile.patch resource is invalid')
    }
    if (entry.sha256 !== undefined && (typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256))) {
      throw new AppError('sync/invalid-manifest', 'The remote profile.patch hash is invalid')
    }
  }
  return manifest
}

function remoteResource(manifest) {
  if (!manifest) return null
  const entry = manifest.resources?.[RESOURCE_PROFILE_PATCH]
  if (!entry || entry.state === 'deleted') return null
  return entry
}

function newManifest(spaceId, vaultId) {
  return {
    protocol: PROTOCOL,
    version: PROTOCOL_VERSION,
    vaultId,
    spaceId,
    generation: 0,
    resources: {},
  }
}

function nextManifest(manifest, spaceId, vaultId, bytes, deviceId) {
  const base = manifest ? structuredClone(manifest) : newManifest(spaceId, vaultId)
  base.protocol = PROTOCOL
  base.version = PROTOCOL_VERSION
  base.vaultId = vaultId
  base.spaceId = spaceId
  base.generation = Number.isInteger(base.generation) ? base.generation + 1 : 1
  base.resources = isObject(base.resources) ? base.resources : {}
  base.resources[RESOURCE_PROFILE_PATCH] = {
    kind: 'profile.patch',
    format: 'yaml-v1',
    sha256: sha256Hex(bytes),
    size: bytes.length,
    state: 'active',
    updatedAt: new Date().toISOString(),
    updatedBy: deviceId,
  }
  return base
}

function updateBase(base, sha256) {
  return {
    schemaVersion: 1,
    resources: {
      ...base.resources,
      [RESOURCE_PROFILE_PATCH]: {
        sha256,
        updatedAt: new Date().toISOString(),
      },
    },
  }
}

function assertRemotePatchUsable(bytes) {
  if (bytes.length > MAX_PATCH_BYTES) {
    throw new AppError('sync/remote-patch-too-large', 'The remote profile patch is larger than this preview accepts')
  }
  const text = bytes.toString('utf8')
  if (!text.includes('dsh-config-cloud')) {
    throw new AppError(
      'sync/unsafe-remote-patch',
      'The remote profile patch does not contain the sync plugin row; refusing to replace the local patch',
    )
  }
}

async function pullRemote(client, context, base, spaceId, remoteEntry, signal) {
  if (!remoteEntry || typeof remoteEntry.sha256 !== 'string') {
    throw new AppError('sync/remote-missing', 'The remote profile patch does not exist')
  }
  const bytes = await client.getBlob(spaceId, remoteEntry.sha256, signal)
  const actual = sha256Hex(bytes)
  if (actual !== remoteEntry.sha256) {
    throw new AppError('sync/blob-corrupt', 'The remote profile patch does not match its manifest hash')
  }
  assertRemotePatchUsable(bytes)
  await writePatchFile(context, bytes)
  await saveBase(context, updateBase(base, remoteEntry.sha256))
  return { status: 'success', action: 'pull', localHash: remoteEntry.sha256, remoteHash: remoteEntry.sha256 }
}

async function pushLocal(client, context, base, spaceId, vaultId, localBytes, localHash, remote, deviceId) {
  const manifest = remote ? validateManifest(remote.manifest, spaceId, vaultId) : null
  if (manifest && !remote?.etag) {
    throw new AppError('sync/no-strong-etag', 'The WebDAV server did not return an ETag for the manifest')
  }
  await client.putBlob(spaceId, localHash, localBytes)
  const next = nextManifest(manifest, spaceId, vaultId, localBytes, deviceId)
  await client.putManifest(spaceId, next, remote?.etag ?? null)
  await saveBase(context, updateBase(base, localHash))
  return { status: 'success', action: 'push', localHash, remoteHash: localHash }
}

/**
 * Sync the current profile's cordis.patch.yml to/from one WebDAV space.
 * The normal path never pulls a remote patch unless the caller explicitly asks
 * for it (`applyRemote` or a `resolution` choice).
 */
export async function syncProfilePatch(client, {
  context,
  config,
  deviceId,
  applyRemote = false,
  resolution = null,
  signal,
}) {
  if (!config.mapping.enabled) {
    throw new AppError('sync/mapping-disabled', 'Sign in to this sync space is disabled for the current profile')
  }
  if (!config.content.profile) {
    throw new AppError('sync/content-disabled', 'Profile configuration sync is disabled')
  }
  if (!config.vault.connected) {
    throw new AppError('vault/not-configured', 'Connect a WebDAV storage before syncing')
  }
  if (!config.vault.id) {
    throw new AppError('vault/not-configured', 'The storage identity is missing; reconnect it')
  }
  const spaceId = config.mapping.spaceId
  const localBytes = await readPatchFile(context)
  const localHash = sha256Hex(localBytes)
  const base = await loadBase(context)
  const baseHash = base.resources[RESOURCE_PROFILE_PATCH]?.sha256 ?? null
  const remote = await client.getManifest(spaceId, signal)
  const manifest = remote ? validateManifest(remote.manifest, spaceId, config.vault.id) : null
  const entry = remoteResource(manifest)
  const remoteHash = entry?.sha256 ?? null
  const remoteMissing = manifest === null || entry === null

  if (resolution === 'local') {
    return pushLocal(client, context, base, spaceId, config.vault.id, localBytes, localHash, remote, deviceId)
  }

  if (resolution === 'remote') {
    if (!entry) throw new AppError('sync/remote-missing', 'There is no remote profile patch to apply')
    return pullRemote(client, context, base, spaceId, entry, signal)
  }

  // First sync: create the remote manifest from this device.
  if (baseHash === null) {
    if (remoteHash === null) {
      return pushLocal(client, context, base, spaceId, config.vault.id, localBytes, localHash, remote, deviceId)
    }
    if (remoteHash === localHash) {
      await saveBase(context, updateBase(base, remoteHash))
      return { status: 'success', action: 'reconcile', localHash, remoteHash }
    }
    return {
      status: 'conflict',
      action: 'conflict',
      localHash,
      remoteHash,
      remoteMissing: false,
    }
  }

  const localChanged = localHash !== baseHash
  const remoteChanged = remoteHash !== baseHash

  if (!localChanged && !remoteChanged) {
    return { status: 'success', action: 'noop', localHash, remoteHash }
  }

  if (localChanged && !remoteChanged) {
    return pushLocal(client, context, base, spaceId, config.vault.id, localBytes, localHash, remote, deviceId)
  }

  if (!localChanged && remoteChanged) {
    if (remoteHash === null) {
      return { status: 'conflict', action: 'conflict', localHash, remoteHash: null, remoteMissing: true }
    }
    if (applyRemote) {
      return pullRemote(client, context, base, spaceId, entry, signal)
    }
    return { status: 'remote-pending', action: 'pending', localHash, remoteHash, remoteMissing: false }
  }

  if (localHash === remoteHash) {
    await saveBase(context, updateBase(base, localHash))
    return { status: 'success', action: 'reconcile', localHash, remoteHash }
  }

  return { status: 'conflict', action: 'conflict', localHash, remoteHash, remoteMissing }
}

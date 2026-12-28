import { Buffer } from 'node:buffer'
import { AppError } from './errors.js'

const PROPFIND_BODY = '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>'

function encodeSegments(segments) {
  return segments.map(segment => encodeURIComponent(segment)).join('/')
}

function normalizeBaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError('vault/invalid-url', 'A WebDAV URL is required')
  }
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new AppError('vault/invalid-url', 'The WebDAV URL is not a valid URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('vault/invalid-url', 'The WebDAV URL must use http or https')
  }
  if (url.username !== '' || url.password !== '') {
    throw new AppError('vault/invalid-url', 'Put credentials in the dedicated fields, not in the URL')
  }
  if (url.search !== '' || url.hash !== '') {
    throw new AppError('vault/invalid-url', 'The WebDAV URL must not contain a query or fragment')
  }
  return url
}

function parseRemoteDir(value) {
  if (value === undefined || value === null || value === '') return []
  if (typeof value !== 'string') {
    throw new AppError('vault/invalid-remote-dir', 'The remote directory must be text')
  }
  const raw = value.trim()
  if (raw === '') return []
  const segments = raw.split('/').filter(Boolean)
  for (const segment of segments) {
    if (segment === '.' || segment === '..' || segment.includes('\\')) {
      throw new AppError('vault/invalid-remote-dir', 'The remote directory must be a relative WebDAV path')
    }
  }
  return segments
}

export function normalizeVaultSettings({ url, remoteDir }) {
  const base = normalizeBaseUrl(url)
  return { url: base.toString(), remoteDir: parseRemoteDir(remoteDir) }
}

export function vaultIdFor({ url, remoteDir }) {
  const base = normalizeBaseUrl(url)
  const normalized = `${base.origin}${base.pathname.replace(/\/+$/, '')}|${parseRemoteDir(remoteDir).join('/')}`
  return `webdav-${Buffer.from(normalized).toString('base64url').slice(0, 32)}`
}

export class WebDavClient {
  constructor({ url, remoteDir, username = '', password = '', signal, fetchImpl }) {
    const base = normalizeBaseUrl(url)
    this.baseUrl = base.toString()
    this.baseOrigin = base.origin
    this.basePath = base.pathname.replace(/\/+$/, '')
    this.remoteDir = parseRemoteDir(remoteDir)
    this.username = username ?? ''
    this.password = password ?? ''
    this.signal = signal
    this.fetchImpl = fetchImpl ?? globalThis.fetch
    if (typeof this.fetchImpl !== 'function') {
      throw new AppError('vault/network-error', 'This DSH runtime has no fetch implementation')
    }
  }

  baseCollectionUrl() {
    const url = new URL(this.baseUrl)
    url.pathname = this.basePath === '' ? '/' : `${this.basePath}/`
    return url
  }

  urlFor(segments = [], { collection = false, underBase = false } = {}) {
    const url = new URL(this.baseUrl)
    const parts = underBase ? segments : [...this.remoteDir, ...segments]
    const suffix = parts.length > 0 ? `${this.basePath}/${encodeSegments(parts)}` : (this.basePath || '')
    url.pathname = collection ? `${suffix || ''}/`.replace(/\/+/g, '/') : (suffix || '/')
    if (collection && url.pathname === '') url.pathname = '/'
    return url
  }

  async request(url, { method, headers = {}, body, anonymous = false } = {}) {
    const requestHeaders = new Headers(headers)
    if (!anonymous && (this.username !== '' || this.password !== '')) {
      requestHeaders.set('Authorization', `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`)
    }
    const signal = this.signal
      ? AbortSignal.any([this.signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000)
    try {
      return await this.fetchImpl(url, {
        method,
        headers: requestHeaders,
        body,
        signal,
        redirect: 'follow',
      })
    } catch (error) {
      if (this.signal?.aborted) throw new AppError('vault/cancelled', 'The operation was cancelled')
      throw new AppError('vault/network-error', error instanceof Error ? error.message : String(error))
    }
  }

  async probeStatus(segments, { collection = true, anonymous = false, underBase = false } = {}) {
    const response = await this.request(this.urlFor(segments, { collection, underBase }), {
      method: 'PROPFIND',
      anonymous,
      headers: {
        Depth: '0',
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: PROPFIND_BODY,
    })
    await response.body?.cancel().catch(() => {})
    return response.status
  }

  async probeBaseStatus(anonymous = false) {
    const response = await this.request(this.baseCollectionUrl(), {
      method: 'PROPFIND',
      anonymous,
      headers: {
        Depth: '0',
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: PROPFIND_BODY,
    })
    await response.body?.cancel().catch(() => {})
    return response.status
  }

  authFailure(action) {
    return new AppError('vault/auth-failed', `${action} failed: the WebDAV server refused the credentials`)
  }

  async assertBaseExists() {
    const status = await this.probeBaseStatus(false)
    if (status === 401 || status === 403) throw this.authFailure('Connection test')
    if (status !== 200 && status !== 207) {
      throw new AppError('vault/collection-missing', `The WebDAV base collection is not available (HTTP ${status})`)
    }
  }

  async mkcol(segments, { underBase = false } = {}) {
    const response = await this.request(this.urlFor(segments, { collection: true, underBase }), { method: 'MKCOL' })
    await response.body?.cancel().catch(() => {})
    if (response.status === 401 || response.status === 403) throw this.authFailure('Creating a collection')
    if (![200, 201, 204, 405].includes(response.status)) {
      throw new AppError('vault/request-failed', `Creating a WebDAV collection failed (HTTP ${response.status})`)
    }
  }

  async ensureRemoteRoot() {
    await this.assertBaseExists()
    for (let index = 0; index < this.remoteDir.length; index += 1) {
      const segments = this.remoteDir.slice(0, index + 1)
      const status = await this.probeStatus(segments, { underBase: true })
      if (status === 401 || status === 403) throw this.authFailure('Checking the remote directory')
      if (status === 200 || status === 207) continue
      if (status === 404) {
        await this.mkcol(segments, { underBase: true })
        const after = await this.probeStatus(segments, { underBase: true })
        if (after !== 200 && after !== 207 && after !== 405) {
          throw new AppError('vault/request-failed', `The remote directory could not be created (HTTP ${after})`)
        }
        continue
      }
      throw new AppError('vault/request-failed', `The remote directory could not be checked (HTTP ${status})`)
    }
  }

  async ensurePath(segments) {
    await this.ensureRemoteRoot()
    for (let index = 0; index < segments.length; index += 1) {
      const relative = [...this.remoteDir, ...segments.slice(0, index + 1)]
      const status = await this.probeStatus(relative, { underBase: true })
      if (status === 401 || status === 403) throw this.authFailure('Checking a remote path')
      if (status === 200 || status === 207) continue
      if (status === 404) {
        await this.mkcol(relative, { underBase: true })
        const after = await this.probeStatus(relative, { underBase: true })
        if (after !== 200 && after !== 207 && after !== 405) {
          throw new AppError('vault/request-failed', `A remote directory could not be created (HTTP ${after})`)
        }
        continue
      }
      throw new AppError('vault/request-failed', `A remote directory could not be checked (HTTP ${status})`)
    }
  }

  async checkPrivacy() {
    const status = await this.probeStatus([], { anonymous: true })
    if (status === 401 || status === 403) return 'private'
    if (status === 200 || status === 207) return 'public'
    return 'unknown'
  }

  async testAuth() {
    const status = await this.probeBaseStatus(false)
    if (status === 401 || status === 403) throw this.authFailure('Connection test')
    if (status !== 200 && status !== 207) {
      throw new AppError('vault/request-failed', `The WebDAV base collection answered HTTP ${status}`)
    }
    return true
  }

  async testConnection() {
    await this.testAuth()
    // A connection test is read-only: check the Vault root when it exists; otherwise judge the base collection.
    let targetStatus = await this.probeStatus([], { anonymous: true })
    if (targetStatus === 404) targetStatus = await this.probeBaseStatus(true)
    const privacy = targetStatus === 401 || targetStatus === 403 ? 'private'
      : targetStatus === 200 || targetStatus === 207 ? 'public' : 'unknown'
    return { ok: true, privacy }
  }

  async connect() {
    await this.testAuth()
    await this.ensureRemoteRoot()
    const privacy = await this.checkPrivacy()
    return { ok: true, privacy }
  }

  manifestSegments(spaceId) {
    return ['dsh-config-cloud', 'v1', 'spaces', spaceId, 'manifest.json']
  }

  blobSegments(spaceId, sha256) {
    return ['dsh-config-cloud', 'v1', 'spaces', spaceId, 'blobs', sha256]
  }

  async getManifest(spaceId) {
    const response = await this.request(this.urlFor(this.manifestSegments(spaceId)), { method: 'GET' })
    if (response.status === 404) {
      await response.body?.cancel().catch(() => {})
      return null
    }
    if (response.status === 401 || response.status === 403) throw this.authFailure('Reading the manifest')
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {})
      throw new AppError('vault/request-failed', `Reading the manifest failed (HTTP ${response.status})`)
    }
    const text = await response.text()
    let manifest
    try {
      manifest = JSON.parse(text)
    } catch {
      throw new AppError('sync/invalid-manifest', 'The remote manifest is not valid JSON')
    }
    return { manifest, etag: response.headers.get('etag') }
  }

  async putManifest(spaceId, manifest, etag) {
    await this.ensurePath(['dsh-config-cloud', 'v1', 'spaces', spaceId])
    const headers = { 'Content-Type': 'application/json; charset=utf-8' }
    if (etag !== null && etag !== undefined) {
      if (etag.startsWith('W/')) {
        throw new AppError('sync/no-strong-etag', 'The WebDAV server returned a weak ETag; conditional writes are unsafe')
      }
      headers['If-Match'] = etag
    } else {
      headers['If-None-Match'] = '*'
    }
    const response = await this.request(this.urlFor(this.manifestSegments(spaceId)), {
      method: 'PUT',
      headers,
      body: `${JSON.stringify(manifest, null, 2)}\n`,
    })
    await response.body?.cancel().catch(() => {})
    if (response.status === 401 || response.status === 403) throw this.authFailure('Writing the manifest')
    if (response.status === 412) {
      throw new AppError('sync/cas-conflict', 'The remote manifest changed while this sync was writing')
    }
    if (![200, 201, 204].includes(response.status)) {
      throw new AppError('vault/request-failed', `Writing the manifest failed (HTTP ${response.status})`)
    }
    return { etag: response.headers.get('etag') }
  }

  async putBlob(spaceId, sha256, bytes) {
    await this.ensurePath(['dsh-config-cloud', 'v1', 'spaces', spaceId, 'blobs'])
    const response = await this.request(this.urlFor(this.blobSegments(spaceId, sha256)), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'If-None-Match': '*',
      },
      body: bytes,
    })
    await response.body?.cancel().catch(() => {})
    if (response.status === 401 || response.status === 403) throw this.authFailure('Writing a blob')
    if (response.status === 412) return { exists: true }
    if (![200, 201, 204].includes(response.status)) {
      throw new AppError('vault/request-failed', `Writing a blob failed (HTTP ${response.status})`)
    }
    return { exists: false }
  }

  async getBlob(spaceId, sha256) {
    const response = await this.request(this.urlFor(this.blobSegments(spaceId, sha256)), { method: 'GET' })
    if (response.status === 404) {
      await response.body?.cancel().catch(() => {})
      throw new AppError('sync/blob-missing', 'The remote blob referenced by the manifest is missing')
    }
    if (response.status === 401 || response.status === 403) throw this.authFailure('Reading a blob')
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {})
      throw new AppError('vault/request-failed', `Reading a blob failed (HTTP ${response.status})`)
    }
    return Buffer.from(await response.arrayBuffer())
  }
}

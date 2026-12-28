import http from 'node:http'
import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks)))
    request.on('error', reject)
  })
}

function collectionPath(pathname) {
  const decoded = decodeURIComponent(pathname)
  const normalized = decoded.replace(/\/+$/, '')
  return normalized === '' ? '/' : normalized
}

/**
 * A deliberately small WebDAV fixture: enough methods for the preview's
 * collection, manifest/blob, ETag, and authentication paths.
 */
export async function startWebDavFixture({ requireAuth = true } = {}) {
  const collections = new Set(['/dsh'])
  const files = new Map()
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    const path = collectionPath(url.pathname)
    const isCollection = request.url?.endsWith('/') === true

    if (requireAuth) {
      const expected = `Basic ${Buffer.from('alice:secret').toString('base64')}`
      if (request.headers.authorization !== expected) {
        response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="dsh-config-cloud-test"' })
        response.end('unauthorized')
        return
      }
    }

    if (request.method === 'PROPFIND') {
      if (collections.has(path)) {
        response.writeHead(207, { 'Content-Type': 'application/xml' })
        response.end('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"><d:response><d:href>/</d:href></d:response></d:multistatus>')
      } else if (files.has(path) && !isCollection) {
        response.writeHead(207, { 'Content-Type': 'application/xml' })
        response.end('<?xml version="1.0"?><d:multistatus xmlns:d="DAV:"/>')
      } else {
        response.writeHead(404)
        response.end('not found')
      }
      return
    }

    if (request.method === 'MKCOL') {
      if (collections.has(path) || files.has(path)) {
        response.writeHead(405)
        response.end('exists')
        return
      }
      const parent = path.split('/').slice(0, -1).join('/') || '/'
      if (!collections.has(parent)) {
        response.writeHead(409)
        response.end('parent missing')
        return
      }
      collections.add(path)
      response.writeHead(201)
      response.end()
      return
    }

    if (request.method === 'GET') {
      const file = files.get(path)
      if (!file) {
        response.writeHead(404)
        response.end('not found')
        return
      }
      response.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(file.bytes.length),
        ETag: `"${file.version}"`,
      })
      response.end(file.bytes)
      return
    }

    if (request.method === 'PUT') {
      const parent = path.split('/').slice(0, -1).join('/') || '/'
      if (!collections.has(parent)) {
        response.writeHead(409)
        response.end('parent missing')
        return
      }
      const ifMatch = request.headers['if-match']
      const ifNoneMatch = request.headers['if-none-match']
      const current = files.get(path)
      if (ifMatch !== undefined) {
        if (!current || `"${current.version}"` !== ifMatch) {
          response.writeHead(412)
          response.end('if-match failed')
          return
        }
      }
      if (ifNoneMatch === '*' && current) {
        response.writeHead(412)
        response.end('already exists')
        return
      }
      const bytes = await readBody(request)
      const version = randomUUID()
      files.set(path, { bytes, version })
      response.writeHead(current ? 204 : 201, { ETag: `"${version}"` })
      response.end()
      return
    }

    response.writeHead(405, { Allow: 'PROPFIND, MKCOL, GET, PUT' })
    response.end('method not allowed')
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  const origin = `http://127.0.0.1:${address.port}`
  return {
    baseUrl: `${origin}/dsh`,
    origin,
    files,
    collections,
    close: () => new Promise(resolve => server.close(() => resolve())),
  }
}

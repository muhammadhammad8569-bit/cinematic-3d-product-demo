import { handleApi } from './api'
import type { Env, Execution } from './config'
import assets from 'aura:static'

const filmSource = 'https://aura-horology.tenaciousmatch5.chatgpt.site/assets/aura-film.mp4'
const security = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

const decode = (encoded: string) => Uint8Array.from(atob(encoded), character => character.charCodeAt(0))

function serve(request: Request, pathname: string) {
  const status = Object.hasOwn(assets, pathname) && pathname !== '/404.html' ? 200 : 404
  const [type, encoded, etag] = assets[status === 200 ? pathname : '/404.html']
  const headers = new Headers({
    ...security, 'Content-Type': type, ETag: etag,
    'Cache-Control': /-[\w-]{8}\.(js|css|woff2?)$/.test(pathname)
      ? 'private, max-age=31536000, immutable' : 'private, max-age=300',
  })
  if (status === 200 && request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })
  return new Response(request.method === 'HEAD' ? null : decode(encoded), { status, headers })
}

async function serveFilm(request: Request) {
  const headers = new Headers()
  for (const name of ['range', 'if-none-match', 'if-modified-since']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }
  try {
    const result = await fetch(filmSource, { method: request.method, headers, signal: AbortSignal.timeout(5000) })
    if (result.ok || result.status === 304) return new Response(result.body, result)
  } catch {}
  return Response.redirect(filmSource, 307)
}

export default {
  async fetch(request: Request, env: Env, ctx: Execution) {
    const { pathname, search } = new URL(request.url)
    if (pathname.startsWith('/api/')) return handleApi(request, env, ctx)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    if (pathname === '/assets/aura-film.mp4') return serveFilm(request)
    if (pathname !== '/' && !pathname.endsWith('/') && Object.hasOwn(assets, pathname + '/')) {
      return new Response(null, { status: 308, headers: { Location: pathname + '/' + search } })
    }
    return serve(request, pathname)
  },
}

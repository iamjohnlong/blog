import { createMiddleware, createServerOnlyFn } from '@tanstack/react-start'
import { removeResponseHeader, setResponseHeader } from '@tanstack/react-start/server'
import { createHttpClient, type HttpClient } from '@zelto/client'

let client: HttpClient | undefined

/**
 * The Zelto Content API client, server side only: it reads ZELTO_URL and ZELTO_TOKEN
 * (a published-only read token) from the server's environment, so the token never reaches the
 * browser.
 */
export function zelto(): HttpClient {
  if (client) return client
  const url = process.env.ZELTO_URL
  const token = process.env.ZELTO_TOKEN
  if (!url || !token) {
    throw new Error('Set ZELTO_URL and ZELTO_TOKEN (see .env.example)')
  }
  client = createHttpClient({ url, token, fetchOptions: { cache: 'no-store' } })
  return client
}

/**
 * The client for a read: the published one, or, for a Studio preview, one that reads with the
 * preview token the Studio put in the URL (`?preview={token}` under Settings → Previews). Preview
 * tokens read drafts, so the same queries show unpublished changes. The response then stays out of
 * every shared cache and out of search engines (`previewResponse`).
 */
export function zeltoFor(preview: string | undefined): HttpClient {
  if (!preview) return zelto()
  const url = process.env.ZELTO_URL
  if (!url) throw new Error('Set ZELTO_URL (see .env.example)')
  previewResponse()
  return createHttpClient({ url, token: preview, fetchOptions: { cache: 'no-store' } })
}

/** A preview shows drafts and carries its token in the URL: nothing may cache or index it. */
const previewResponse = createServerOnlyFn(() => {
  removeResponseHeader('CDN-Cache-Control')
  setResponseHeader('Cache-Control', 'private, no-store')
  setResponseHeader('X-Robots-Tag', 'noindex')
})

/**
 * A short cache for post responses: shared caches that read CDN-Cache-Control (Vercel, Netlify,
 * Cloudflare) keep them for a minute and serve them stale while they refresh. Browsers always
 * revalidate, so a publish shows up on the next page load.
 */
export const shortCacheMiddleware = createMiddleware({ type: 'function' }).server(({ next }) => {
  setResponseHeader('Cache-Control', 'public, max-age=0, must-revalidate')
  setResponseHeader('CDN-Cache-Control', 'max-age=60, stale-while-revalidate=300')
  return next()
})

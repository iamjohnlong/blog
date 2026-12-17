import { createMiddleware } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'
import { createHttpClient, type HttpClient } from '@tessera-cms/client'

let client: HttpClient | undefined

/**
 * The Tessera Content API client, server side only: it reads TESSERA_URL and TESSERA_TOKEN
 * (a published-only read token) from the server's environment, so the token never reaches the
 * browser.
 */
export function tessera(): HttpClient {
  if (client) return client
  const url = process.env.TESSERA_URL
  const token = process.env.TESSERA_TOKEN
  if (!url || !token) {
    throw new Error('Set TESSERA_URL and TESSERA_TOKEN (see .env.example)')
  }
  client = createHttpClient({ url, token, fetchOptions: { cache: 'no-store' } })
  return client
}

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

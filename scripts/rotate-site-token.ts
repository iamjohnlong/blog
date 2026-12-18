#!/usr/bin/env node
/**
 * Rotates the site's Tessera read token (TESSERA_TOKEN) with the Management SDK, without
 * downtime: the old token keeps working until production runs on the new one.
 *
 * Usage:
 *   node --env-file=.env.local scripts/rotate-site-token.ts [--dry-run]
 *
 * --dry-run reads everything below and prints the plan; it changes nothing.
 *
 * Environment:
 *   TESSERA_URL               HTTP actions URL (https://<deployment>.convex.site)
 *   TESSERA_MANAGEMENT_TOKEN  token of the blog's main environment with settings:write. A new
 *                             token can't outlive it: when it expires, so does the new site token
 *   TESSERA_TOKEN             the current site token
 * Also the Vercel CLI, logged in, with this folder linked to the project (`vercel link`).
 *
 * Steps:
 *   1. tokens.list(): finds the current site token by its prefix;
 *   2. tokens.create(): a new one with the same name, permissions, stages, role and IP
 *      allowlist, checked by reading a post with it;
 *   3. Vercel: TESSERA_TOKEN set to the new secret in each environment that has it;
 *   4. .env.local: TESSERA_TOKEN replaced;
 *   5. Vercel: the live production deployment redeployed, and its /blog fetched;
 *   6. tokens.revoke(): the old token.
 * A failure in 2 or 3 undoes them (Vercel's old value restored, the new token revoked). A failure
 * in 5 keeps the old token: the live deployment still uses it. Secrets are never printed.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHttpClient } from '@tessera-cms/client'
import { ManagementClient } from '@tessera-cms/management'

interface VercelEnv {
  id: string
  key: string
  type: string
  target: string[]
}

const ENV_FILE = '.env.local'
const dryRun = process.argv.includes('--dry-run')
const url = requireEnv('TESSERA_URL')
const tessera = new ManagementClient({ url, token: requireEnv('TESSERA_MANAGEMENT_TOKEN') })
const oldSecret = requireEnv('TESSERA_TOKEN')
const { projectId, orgId } = readVercelLink()

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} (see the header of scripts/rotate-site-token.ts)`)
  return value
}

function readVercelLink(): { projectId: string; orgId: string } {
  try {
    return JSON.parse(readFileSync('.vercel/project.json', 'utf8'))
  } catch {
    throw new Error('Link this folder to the Vercel project first: vercel link')
  }
}

/** The Vercel REST API through the CLI's login; bodies go over stdin, so secrets stay out of argv. */
function vercel<T>(path: string, method = 'GET', body?: unknown): T {
  const args = ['api', `${path}${path.includes('?') ? '&' : '?'}teamId=${orgId}`, '-X', method, '--raw']
  if (body !== undefined) args.push('--input', '-')
  if (method === 'DELETE') args.push('--dangerously-skip-permissions')
  try {
    const out = execFileSync('vercel', args, {
      input: body === undefined ? '' : JSON.stringify(body),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    return JSON.parse(out) as T
  } catch (error) {
    const stderr =
      error instanceof Error && 'stderr' in error && typeof error.stderr === 'string'
        ? error.stderr.trim().split('\n').at(-1)
        : undefined
    throw new Error(`Vercel ${method} ${path} failed${stderr ? `: ${stderr}` : ''}`)
  }
}

function setVercelToken(envs: VercelEnv[], secret: string): void {
  for (const env of envs) vercel(`/v9/projects/${projectId}/env/${env.id}`, 'PATCH', { value: secret })
}

// 1. The current site token, and what Vercel holds.
const viewer = await tessera.viewer()
const old = (await tessera.tokens.list()).find((token) => oldSecret.startsWith(token.prefix))
if (!old) throw new Error(`TESSERA_TOKEN in ${ENV_FILE} matches no token of ${viewer.project}/${viewer.environment}`)

const envs = vercel<{ envs: VercelEnv[] }>(`/v10/projects/${projectId}/env`).envs.filter(
  (env) => env.key === 'TESSERA_TOKEN',
)
if (!envs.length) throw new Error('The Vercel project has no TESSERA_TOKEN')
const project = vercel<{ name: string; targets?: { production?: { alias?: string[] } } }>(`/v9/projects/${projectId}`)
const aliases = project.targets?.production?.alias ?? []
const domain = aliases.find((alias) => !alias.endsWith('.vercel.app')) ?? aliases[0]
const [live] = vercel<{ deployments: Array<{ uid: string; url: string }> }>(
  `/v6/deployments?projectId=${projectId}&target=production&state=READY&limit=1`,
).deployments
if (!domain || !live) throw new Error(`${project.name} has no live production deployment`)
const scope = vercel<{ slug: string }>(`/v2/teams/${orgId}`).slug
const expiresAt = viewer.token.expiresAt ?? undefined

console.log(
  `1. ${viewer.project}/${viewer.environment}: site token "${old.name}" (${old.prefix}…), ` +
    `${old.permissions.join(', ')} on ${old.stages.join(', ')}\n` +
    `   Vercel ${project.name}: TESSERA_TOKEN (${envs.map((env) => `${env.type}: ${env.target.join(', ')}`).join('; ')}); ` +
    `live https://${domain} (${live.url})\n` +
    `   the new token expires ${expiresAt ?? 'never'}` +
    (expiresAt ? ` (the management token's expiry; renew it in the Studio for a longer-lived one)` : ''),
)
if (dryRun) {
  console.log('--dry-run: nothing changed')
  process.exit(0)
}

// 2. The new token, checked against the Content API before anything uses it.
const { token: newSecret, apiToken } = await tessera.tokens.create({
  name: old.name,
  permissions: old.permissions,
  stages: old.stages,
  role: old.role ?? undefined,
  ipAllowlist: old.ipAllowlist,
  expiresAt,
})
console.log(`2. tokens.create: "${apiToken.name}" (${apiToken.prefix}…), expires ${apiToken.expiresAt ?? 'never'}`)

try {
  const site = createHttpClient({ url, token: newSecret, fetchOptions: { cache: 'no-store' } })
  await site.request('{ posts(first: 1) { slug } }')
  console.log('   reads published posts')

  // 3. Vercel: every TESSERA_TOKEN record, restored to the old value if one fails.
  try {
    setVercelToken(envs, newSecret)
  } catch (error) {
    setVercelToken(envs, oldSecret)
    throw error
  }
  console.log(`3. Vercel: TESSERA_TOKEN updated (${envs.map((env) => env.target.join(', ')).join('; ')})`)
} catch (error) {
  await tessera.tokens.revoke(apiToken.id)
  console.error(`   failed; revoked the new token ${apiToken.prefix}… again, nothing else changed`)
  throw error
}

// 4. .env.local
const envFile = readFileSync(ENV_FILE, 'utf8')
const line = `TESSERA_TOKEN=${newSecret}`
writeFileSync(
  ENV_FILE,
  /^TESSERA_TOKEN=.*$/m.test(envFile)
    ? envFile.replace(/^TESSERA_TOKEN=.*$/m, () => line)
    : `${envFile.trimEnd()}\n${line}\n`,
)
console.log(`4. ${ENV_FILE}: TESSERA_TOKEN replaced (restart npm run dev to pick it up)`)

// 5. Production on the new token.
console.log(`5. Vercel: redeploying ${live.url} to production`)
execFileSync('vercel', ['redeploy', live.url, '--target', 'production', '--scope', scope], {
  stdio: ['ignore', 'inherit', 'inherit'],
})
const check = await fetch(`https://${domain}/blog`, { cache: 'no-store' })
if (!check.ok) {
  throw new Error(
    `https://${domain}/blog answered ${check.status} after the redeploy. The old token ${old.prefix}… is kept; ` +
      `fix the deployment, then revoke it in the Studio or run this script again`,
  )
}
console.log(`   https://${domain}/blog answered ${check.status}`)

// 6. The old token.
await tessera.tokens.revoke(old.id)
console.log(`6. tokens.revoke: ${old.prefix}… revoked`)

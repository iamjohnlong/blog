#!/usr/bin/env node
/**
 * Puts the résumé into Tessera with the Management SDK (@tessera-cms/management): the schema,
 * then the `Resume` singleton from scripts/resume-data.ts. Safe to run again: once the résumé is
 * in Tessera, the Studio's copy wins, and the seed is written over it only with --overwrite.
 *
 * Usage:
 *   node --env-file=.env.local scripts/tessera-resume.ts [--overwrite]
 *
 * Environment:
 *   TESSERA_URL               HTTP actions URL (https://<deployment>.convex.site)
 *   TESSERA_MANAGEMENT_TOKEN  token of the blog's main environment with schema:write,
 *                             settings:write, content:read/create/update/publish on DRAFT and
 *                             PUBLISHED
 *   TESSERA_TOKEN             the site's published-only read token, used to check the result
 *
 * Steps:
 *   1. viewer(): which project, environment and permissions the token has;
 *   2. schema.get() → the ops for whatever is missing of the ResumeSkillGroup and ResumeRole
 *      components and the Resume singleton → schema.apply() as one changeset from code;
 *   3. tokens.create(): a 15-minute token with only the content permissions the write needs;
 *   4. with it, the Content API's REST API: reads the résumé, and when there is none (or it
 *      differs and --overwrite is given) PUT /rest/v1/resume, then publish;
 *   5. tokens.revoke(), and a read of the published résumé with the site's own token.
 */
import { randomBytes } from 'node:crypto'
import { createHttpClient } from '@tessera-cms/client'
import { ApiError, ManagementClient } from '@tessera-cms/management'
import { resumeSeed, type ResumeRoleSeed } from './resume-data.ts'

// The SDK takes SchemaOp[] but doesn't export the type, so it's read off the method.
type SchemaPlan = Parameters<ManagementClient['schema']['apply']>[0]
type SchemaOp = SchemaPlan['ops'][number]
type ModelDef = Extract<SchemaOp, { op: 'createModel' }>['model']
type FieldDef = ModelDef['fields'][number]

const overwrite = process.argv.includes('--overwrite')
const url = requireEnv('TESSERA_URL')
const tessera = new ManagementClient({ url, token: requireEnv('TESSERA_MANAGEMENT_TOKEN') })
const readToken = requireEnv('TESSERA_TOKEN')

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} (see the header of scripts/tessera-resume.ts)`)
  return value
}

/** Same shape as Tessera's own ids: `${prefix}_` and 12 chars of [a-z0-9]. */
function newId(prefix: 'mdl' | 'fld'): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  return `${prefix}_${Array.from(randomBytes(12), (byte) => alphabet[byte % alphabet.length]).join('')}`
}

function field(apiId: string, displayName: string, type: FieldDef['type'], extra: Partial<FieldDef> = {}): FieldDef {
  return {
    id: newId('fld'),
    apiId,
    displayName,
    type,
    list: false,
    required: false,
    unique: false,
    localized: false,
    filterable: false,
    searchable: false,
    visibility: 'readWrite',
    ...extra,
  }
}

// 1. Who am I?
const viewer = await tessera.viewer()
console.log(
  `1. viewer: project ${viewer.project}, environment ${viewer.environment}, schema v${viewer.schemaVersion}, ` +
    `token "${viewer.token.name}" [${viewer.token.permissions.join(', ')}]`,
)

// 2. Schema.
const { schemaVersion, snapshot } = await tessera.schema.get()
const existing = (apiId: string) => snapshot.models.find((model) => model.apiId === apiId)
const modelId = (apiId: string) => existing(apiId)?.id ?? newId('mdl')
const ids = { skillGroup: modelId('ResumeSkillGroup'), role: modelId('ResumeRole'), resume: modelId('Resume') }
const nameField =
  existing('Resume')?.fields.find((candidate) => candidate.apiId === 'name') ??
  field('name', 'Name', 'string', { required: true })

const desired: ModelDef[] = [
  {
    id: ids.skillGroup,
    apiId: 'ResumeSkillGroup',
    pluralApiId: 'ResumeSkillGroups',
    displayName: 'Résumé skill group',
    kind: 'component',
    fields: [
      field('label', 'Label', 'string', { required: true }),
      field('items', 'Items', 'string', { list: true }),
    ],
  },
  {
    id: ids.role,
    apiId: 'ResumeRole',
    pluralApiId: 'ResumeRoles',
    displayName: 'Résumé role',
    description: 'A job: company, title, dates (no end date: current), and highlights or a summary.',
    kind: 'component',
    fields: [
      field('company', 'Company', 'string', { required: true }),
      field('title', 'Title', 'string', { required: true }),
      field('location', 'Location', 'string'),
      field('startDate', 'Start date', 'date', { required: true }),
      field('endDate', 'End date', 'date', { description: 'Leave empty for the current role.' }),
      field('summary', 'Summary', 'text'),
      field('highlights', 'Highlights', 'string', { list: true }),
    ],
  },
  {
    id: ids.resume,
    apiId: 'Resume',
    pluralApiId: 'Resumes',
    displayName: 'Résumé',
    description: 'The résumé shown at /resume.',
    kind: 'singleton',
    titleFieldId: nameField.id,
    fields: [
      nameField,
      field('headline', 'Headline', 'string', { required: true }),
      field('stack', 'Stack', 'string', { list: true }),
      field('location', 'Location', 'string'),
      field('email', 'Email', 'email'),
      field('summary', 'Summary', 'text'),
      field('skills', 'Skills', 'component', { list: true, config: { allowedComponentIds: [ids.skillGroup] } }),
      field('aiDevelopment', 'AI-assisted development', 'string', { list: true }),
      field('experience', 'Experience', 'component', { list: true, config: { allowedComponentIds: [ids.role] } }),
      field('earlierExperience', 'Earlier experience', 'component', {
        list: true,
        config: { allowedComponentIds: [ids.role] },
      }),
    ],
  },
]

const ops: SchemaOp[] = []
for (const model of desired) {
  const current = existing(model.apiId)
  if (!current) {
    ops.push({ op: 'createModel', model })
    continue
  }
  for (const wanted of model.fields) {
    if (!current.fields.some((candidate) => candidate.apiId === wanted.apiId)) {
      ops.push({ op: 'addField', modelId: current.id, field: wanted })
    }
  }
}

if (ops.length === 0) {
  console.log(`2. schema: up to date at v${schemaVersion}`)
} else {
  try {
    const applied = await tessera.schema.apply({
      baseSchemaVersion: schemaVersion,
      ops,
      title: 'Résumé (scripts/tessera-resume.ts)',
      confirmDestructive: false,
    })
    console.log(
      `2. schema: applied ${ops.length} op(s) [${ops.map((op) => op.op).join(', ')}] as changeset ` +
        `${applied.changesetId}, v${schemaVersion} → v${applied.schemaVersion}`,
    )
  } catch (error) {
    if (error instanceof ApiError) console.error(`schema.apply refused: ${error.code}`, error.details ?? '')
    throw error
  }
}

// 3. A short-lived token with only what the content write needs.
const { token: contentToken, apiToken } = await tessera.tokens.create({
  name: 'Résumé import (temporary)',
  permissions: ['content:read', 'content:create', 'content:update', 'content:publish'],
  stages: ['DRAFT', 'PUBLISHED'],
  expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
})
console.log(`3. tokens.create: "${apiToken.name}" (${apiToken.prefix}…), expires ${apiToken.expiresAt}`)

try {
  // 4. Content, through the Content API's REST writes: the SDK has no content methods.
  const role = (seed: ResumeRoleSeed) => ({
    component: 'ResumeRole',
    data: {
      company: seed.company,
      title: seed.title,
      location: seed.location ?? null,
      startDate: seed.startDate,
      endDate: seed.endDate ?? null,
      summary: seed.summary ?? null,
      highlights: seed.highlights ?? [],
    },
  })
  const fields = {
    name: resumeSeed.name,
    headline: resumeSeed.headline,
    stack: resumeSeed.stack,
    location: resumeSeed.location,
    email: resumeSeed.email,
    summary: resumeSeed.summary,
    skills: resumeSeed.skills.map((group) => ({ component: 'ResumeSkillGroup', data: group })),
    aiDevelopment: resumeSeed.aiDevelopment,
    experience: resumeSeed.experience.map(role),
    earlierExperience: resumeSeed.earlierExperience.map(role),
  }

  interface RestEntry {
    id: string
    documentInStages: string[]
    fields: Record<string, unknown>
  }
  const rest = async (method: string, path: string, body?: unknown): Promise<RestEntry | null> => {
    const response = await fetch(new URL(`/rest/v1/${path}`, url), {
      method,
      headers: { Authorization: `Bearer ${contentToken}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (method === 'GET' && response.status === 404) return null
    const json = await response.json()
    if (!response.ok) throw new Error(`${method} /rest/v1/${path}: ${response.status} ${JSON.stringify(json.error ?? json)}`)
    return json.data
  }
  // Component items come back with their ids; the seed has none. Keys sorted, so order can't differ.
  const comparable = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(comparable)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'id')
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, inner]) => [key, comparable(inner)]),
    )
  }

  const current = await rest('GET', 'resume?stage=DRAFT')
  const same = current !== null && JSON.stringify(comparable(current.fields)) === JSON.stringify(comparable(fields))
  if (same && current.documentInStages.includes('PUBLISHED')) {
    console.log(`4. content: résumé ${current.id} already matches the seed and is published; nothing to write`)
  } else if (current && !same && !overwrite) {
    console.log(`4. content: résumé ${current.id} differs from the seed (edited in the Studio?); kept. --overwrite replaces it`)
  } else {
    const draft = same ? current : await rest('PUT', 'resume', fields)
    const published = await rest('POST', 'resume/publish')
    console.log(
      `4. content: ${same ? 'unchanged draft' : 'PUT /rest/v1/resume →'} ${draft?.id}; publish → ${published?.documentInStages.join(' + ')}`,
    )
  }
} finally {
  await tessera.tokens.revoke(apiToken.id)
  console.log(`5. tokens.revoke: ${apiToken.prefix}… revoked`)
}

// Proof: the site's published-only token sees the résumé.
const site = createHttpClient({ url, token: readToken, fetchOptions: { cache: 'no-store' } })
const { resume } = await site.request<{
  resume: { name: string; headline: string; experience: Array<{ company: string }>; publishedAt: string } | null
}>('{ resume { name headline publishedAt experience { company } } }')
if (!resume) throw new Error('The site token reads no published résumé')
console.log(
  `   read back with the site token: ${resume.name}, ${resume.headline}; ${resume.experience.length} roles ` +
    `(${resume.experience.map((item) => item.company).join(', ')}); published ${resume.publishedAt}`,
)

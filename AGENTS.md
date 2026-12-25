# Repository Guidelines

## Project Overview

A blog built with TanStack Start and Solid 2 (not Solid 1, and no React), deployed on Vercel at www.johnjlong.com. Posts and the résumé live in the Zelto CMS (cms.johnjlong.com, Blog project) and are fetched on the server per request, so a publish shows without a rebuild. Posts have swipeable image galleries; `[section:name]` … `[/section]` in a body shows that text beside the gallery called `name`.

## Architecture & Data Flow

```
Zelto Content API (GraphQL) → src/lib/zelto.ts (client, server only)
                                    ↓
                    src/lib/posts.ts, src/lib/resume.ts (queries typed by src/lib/zelto.gen.ts)
                                    ↓
                    server functions (createServerFn) → routes → BlogContent, galleries
```

**Key flow:**
1. `src/lib/zelto.ts` creates the Content API client from `ZELTO_URL` and `ZELTO_TOKEN` (a published-only read token that never expires); it runs on the server only, so the token never reaches the browser.
2. `src/lib/posts.ts` queries posts (Markdown bodies converted to HTML with remark); `src/lib/resume.ts` reads the `Resume` singleton.
3. Routes load them through server functions with `shortCacheMiddleware`: `CDN-Cache-Control: max-age=60, stale-while-revalidate=300`.
4. Draft previews: `/blog/<slug>?preview=<token>` (the Studio's Preview and Share links) reads the DRAFT stage with that token instead; those responses are `private, no-store` and `noindex`, and skip the CDN header.
5. Only pages without Zelto content are prerendered (`vite.config.ts`).

## Key Directories

| Directory | Purpose |
|-----------|---------|
| `src/routes/` | File-based routing (TanStack Router): `/`, `/blog`, `/blog/$slug`, `/resume`, `/family-tree` |
| `src/components/` | Solid components (BlogContent, galleries, reading progress) |
| `src/lib/` | The Zelto client and queries, typegen output, utilities |
|`scripts/`|Management SDK scripts: résumé import, site token rotation, the original Markdown import|
|`src/components/family-tree/`, `src/lib/family-tree/`|The `/family-tree` page: Solid Flow canvas, person panel, scoped CSS; data schema and layout|
| `content/posts/` | The Markdown posts as they were before the import into Zelto (no longer read) |

## Development Commands

```bash
npm run dev                  # Dev server on port 3000 (needs ZELTO_URL and ZELTO_TOKEN in .env.local)
npm run build                # Build for the host (.vercel/output on Vercel, .output locally)
npm run preview              # Preview the production build
npm run test                 # Vitest
npm run typegen              # Regenerate src/lib/zelto.gen.ts after changing a query or the schema
npm run zelto:resume         # Put the résumé into Zelto (Management SDK)
npm run zelto:rotate-token   # Replace ZELTO_TOKEN in Vercel and .env.local, then revoke the old one
```

## Docs

Every change that adds or changes behavior updates the docs in the same commit: README.md for what a person running or editing the blog needs to know (environment, previews, scripts), and this file for architecture and conventions.

## Code Conventions & Patterns

### File Naming
- Routes: `index.tsx` for index, `$param.tsx` for dynamic segments
- Components: PascalCase (`Gallery.tsx`, `BlogContent.tsx`)
- Utilities: camelCase (`posts.ts`)

### Route Definition Pattern
```typescript
// createFileRoute with path, loader using server function, head for meta, component
export const Route = createFileRoute('/blog/$slug')({
  loader: ({ params }) => getPost({ data: params.slug }),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.title ?? 'Post' }],
  }),
  component: BlogPost,
})
```

### Server Functions
```typescript
// Zelto content is read per request; shortCacheMiddleware sets the CDN cache headers
// (and private, no-store for previews).
const getPost = createServerFn({ method: 'GET' })
  .middleware([shortCacheMiddleware])
  .validator((input: { slug: string; preview?: string }) => input)
  .handler(async ({ data }) => getPostWithHtml(data.slug, data.preview))
```

### Solid 2
- Read `node_modules/solid-js/CHEATSHEET.md` first: the API differs from Solid 1 and from React.
- Router hooks return accessors: `const post = Route.useLoaderData()`, then `post().title`.
- ARIA states need strings (`aria-pressed={on() ? 'true' : 'false'}`); a boolean only adds or removes the attribute, which suits `data-*`.
- Browser-only setup goes in `onSettled`, which returns its cleanup. Code without reactive state is a plain function in `src/lib/` (`slider-canvas.ts`, `wheel-navigation.ts`).
- The dev server's console reports hydration and reactivity mistakes; keep it empty.

### Performance
- `inlineCss` in `vite.config.ts` puts each page's CSS in its HTML, so import stylesheets for their side effect, not with `?url`.
- Fonts are self-hosted (`@fontsource-variable`) and not preloaded: a preload competes with what the first paint needs.
- `BlogContent` loads the gallery with `lazy()`, so posts without one don't download it.
- `getPostWithHtml` leaves the Markdown on the server; return only what the page shows.

### Styling
- Tailwind CSS v4 with `@tailwindcss/typography` plugin
- Dark theme via tokens in `src/styles.css` (`.dark`): warm graphite `bg-background`, `text-foreground`, `text-muted-foreground`
- Accent: soft sage `text-primary` / `bg-primary`; no glows, scanlines or other CRT effects
- Type: Geist (`font-sans`) for reading text, Geist Mono (`font-mono`) only for small technical accents (logo, dates, labels)
- Prose styling via utility modifiers: `prose-invert prose-headings:text-foreground prose-a:text-primary`
- Full-bleed pattern: `left-1/2 -ml-[50vw] w-screen`

### TypeScript
- Strict mode enabled
- Path alias: `@/*` → `./src/*`
- Interfaces for data: `PostMeta`, `Post`, `GalleryImage`

## Important Files

| File | Purpose |
|------|---------|
| `vite.config.ts` | Vite + TanStack Start config; prerenders only pages without Zelto content |
| `zelto.config.ts` | Typegen settings |
| `src/lib/zelto.ts` | The Content API client (server only), preview tokens, cache middleware |
| `src/lib/posts.ts` | Post queries and Markdown → HTML |
| `src/lib/resume.ts` | The résumé singleton |
| `src/lib/zelto.gen.ts` | Typegen output (DO NOT EDIT; `npm run typegen`) |
| `src/routeTree.gen.ts` | Auto-generated route tree (DO NOT EDIT) |

## Content Schema

Posts are entries of the `Post` model in Zelto: `title`, `slug` (the URL), `date`, `description`, `coverImage`, `body` (Markdown) and `galleries` (each a `name` and images with captions). Change the schema in the Studio (or with the Management SDK), then run `npm run typegen`.

## Family Tree

`/family-tree` draws `content/family.json` with Solid Flow (`@dschz/solid-flow`), in the browser only (`ssr: false`). It is unlisted: do not link to it, and keep its `noindex`. `__root.tsx` leaves out the blog's header and footer there.

- **Privacy:** the repository is public. Never add birth dates or places for living people to `content/family.json`.
- **Bundle:** `src/routes/family-tree.tsx` may import the data only through its component, which is split into its own chunk. Anything its other options import ships with every page, which is why `evidence.ts` is separate from `family.ts`.
- **Panels:** the person panel fills the screen on phones and has no gestures; it stays mounted (`inert` while closed) so that it can slide away, only its transform animates, and the tree does not move until the panel covers it. The phone's menu is Kobalte's drawer. Both render inside the page's root so the scoped styles reach them.
- **Styles:** `family-tree.css` has its own palette and is nested under `.family-tree`; keep new rules inside it and prefix keyframes with `family-tree-`.
- **Performance:** the flow's nodes never change; cards read what does from `ViewContext`, so only those affected update. Cards state their own size and handles, the heart stays above the cards, and phones don't mount the minimap. The comments in `TreeCanvas.tsx` say why.

## Runtime & Tooling

- **Runtime:** Node.js (not Bun)
- **Package manager:** npm
- **Build:** Vite 8.x (Nitro for the server output)
- **Framework:** TanStack Start 2.0 RC with Solid 2 (pinned; README.md says how to upgrade)
- **CSS:** Tailwind CSS v4 (Vite plugin, no config file)

## Testing

- **Framework:** Vitest
- **Run:** `npm run test`
- No tests currently implemented

## Prerendering

`vite.config.ts` prerenders by crawling links from `/`, except `/blog/*` and `/resume`, which come from Zelto per request.

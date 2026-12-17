# Repository Guidelines

## Project Overview

Static blog built with TanStack Start and React 19. Markdown posts with YAML frontmatter are pre-rendered to static HTML at build time. Features swipeable image galleries embedded in content.

## Architecture & Data Flow

```
content/posts/*.md → src/lib/posts.ts → Server Functions → Routes → Static HTML
                          ↓
                    gray-matter (frontmatter)
                    remark (markdown → HTML)
                          ↓
                    BlogContent component
                          ↓
                    Gallery components (Embla carousel)
```

**Key flow:**
1. Markdown files in `content/posts/` define posts with YAML frontmatter
2. `src/lib/posts.ts` reads files, parses frontmatter (gray-matter), converts to HTML (remark)
3. Server functions with `staticFunctionMiddleware` load data at build time
4. TanStack Start prerenders all pages by crawling links from `/`
5. Galleries are defined in frontmatter, rendered via `[gallery:id]` placeholders in content

## Key Directories

| Directory | Purpose |
|-----------|---------|
| `src/routes/` | File-based routing (TanStack Router) |
| `src/components/` | React components (Gallery, BlogContent) |
| `src/lib/` | Utilities (posts.ts for markdown processing) |
| `content/posts/` | Markdown blog posts |
| `dist/client/` | Static HTML output (after build) |

## Development Commands

```bash
npm run dev      # Start dev server on port 3000
npm run build    # Build + prerender static HTML
npm run preview  # Preview production build
npm run test     # Run vitest tests
```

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

### Server Functions (Static)
```typescript
// Always use staticFunctionMiddleware for SSG compatibility
const getPost = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    return getPostWithHtml(slug)
  })
```

### Styling
- Tailwind CSS v4 with `@tailwindcss/typography` plugin
- Dark theme via shadcn tokens in `src/styles.css` (`.dark`): warm graphite `bg-background`, `text-foreground`, `text-muted-foreground`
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
| `vite.config.ts` | Vite + TanStack Start config, prerender settings |
| `src/router.tsx` | Router instance creation |
| `src/routes/__root.tsx` | Root layout, HTML shell, navigation |
| `src/lib/posts.ts` | Markdown processing API |
| `src/components/Gallery.tsx` | Embla carousel image gallery |
| `src/routeTree.gen.ts` | Auto-generated route tree (DO NOT EDIT) |

## Content Schema

### Frontmatter (YAML)
```yaml
---
title: Post Title           # required
date: 2026-02-14            # required, YYYY-MM-DD
description: Brief summary  # required
image: https://...          # optional, cover image URL
galleries:                  # optional
  gallery-id:
    - src: https://...
      alt: Alt text         # optional
      caption: Caption      # optional
---
```

### Gallery Placeholder
Insert in markdown content: `[gallery:gallery-id]`

### File Naming
- Filename becomes slug: `my-post.md` → `/blog/my-post`
- Use kebab-case for filenames

## Runtime & Tooling

- **Runtime:** Node.js (not Bun)
- **Package manager:** npm
- **Build:** Vite 7.x
- **Framework:** TanStack Start 1.x with React 19
- **CSS:** Tailwind CSS v4 (Vite plugin, no config file)

## Testing

- **Framework:** Vitest
- **Run:** `npm run test`
- No tests currently implemented

## Prerendering

Static HTML generation is configured in `vite.config.ts`:
```typescript
tanstackStart({
  prerender: {
    enabled: true,
    crawlLinks: true,  // Discovers all pages from /
  },
})
```

Output goes to `dist/client/` with folder structure matching routes.

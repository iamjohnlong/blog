# Blog

A blog built with TanStack Start and Solid 2, with its posts in the Zelto CMS.

## Features

- **Markdown blog posts** edited in Zelto, with galleries and cover images from its asset library
- **Server rendering per request**, so published changes show without a rebuild
- **File-based routing** with TanStack Router
- **Tailwind CSS v4** for styling
- **Typography plugin** for beautiful prose

## Development

```bash
npm run dev
```

## Production Build

```bash
npm run build
```

The home page is prerendered; `/blog` pages render on the server per request, so the build output (`dist/server` + `dist/client`) needs a server runtime rather than static hosting.

## Content from Zelto

Posts live in [Zelto](https://github.com/iamjohnlong/zelto), not in this repository. Edit them at [cms.johnjlong.com](https://cms.johnjlong.com) → **Blog** project → Content → Post. A `Post` has `title`, `slug` (the URL), `date`, `description`, `coverImage`, `body` (Markdown) and `galleries`: each gallery has a `name` and a list of images with captions. In the body, `[section:name]` … `[/section]` shows that text beside the gallery called `name`, as before.

Published changes show on the next page load, with no rebuild: posts are fetched on the server, per request, from Zelto's Content API (`src/lib/posts.ts`). Responses carry `CDN-Cache-Control: max-age=60, stale-while-revalidate=300`, so behind a CDN a publish can take up to a minute to appear.

**Environment** (in `.env.local`, which is git-ignored; see `.env.example`, and set the same on the host):

| Variable        | Value                                                                |
| --------------- | -------------------------------------------------------------------- |
| `ZELTO_URL`   | `https://decisive-cardinal-585.convex.site`                          |
| `ZELTO_TOKEN` | an API token of the Blog project's `main` environment that reads PUBLISHED content only |

The token is read on the server only and never sent to the browser.

**Draft previews.** The Studio's **Preview** button (and **Share** links) open a post as `/blog/<slug>?preview=<token>`, set under the Blog project's Settings → Previews as `https://www.johnjlong.com/blog/{slug}?preview={token}`. With `?preview=`, the server reads the DRAFT stage with that short-lived token instead of `ZELTO_TOKEN`, so unpublished posts and changes show. Those responses are `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`, and skip the CDN header, so drafts are never cached or indexed. Without the parameter nothing changes.

**Types.** The GraphQL queries in `src/lib/posts.ts` are typed by `zelto typegen`. After changing a query or the Post schema, run:

```bash
npm run typegen
```

It rewrites `src/lib/zelto.gen.ts` (settings in `zelto.config.ts`); `npm run typegen -- --check` fails when it's out of date.

**Importing Markdown.** `scripts/import-markdown-to-zelto.mjs` created the Blog project, its schema and the posts from `content/posts/*.md` (images imported into Zelto's asset library). It skips posts whose slug is already in Zelto, so it's safe to run again; see its header comment for options. Once you no longer need it, `content/posts/` can be deleted.

```bash
node scripts/import-markdown-to-zelto.mjs
```

**Rotating the site token.** `npm run zelto:rotate-token` replaces `ZELTO_TOKEN` with the Management SDK: it creates a new token with the same permissions, sets it in Vercel and `.env.local`, redeploys production, checks `/blog`, and only then revokes the old token. `npm run zelto:rotate-token -- --dry-run` prints the plan and changes nothing. It needs `ZELTO_MANAGEMENT_TOKEN` (with `settings:write`) in `.env.local`, the Vercel CLI logged in, and this folder linked (`vercel link`). A new token can't outlive the management token that creates it, so renew that one in the Studio first if it expires soon.

**Upgrading the client.** `@zelto/client` and `@zelto/cli` install from GitHub tags. To upgrade, change the tag and run typegen again:

```bash
npm install github:iamjohnlong/zelto#client-v0.2.0
npm install -D github:iamjohnlong/zelto#cli-v0.2.0
npm run typegen
```

The tags are listed by `git ls-remote --tags https://github.com/iamjohnlong/zelto`. In `package.json`, the `@zelto/cli` override keeps the CLI on this app's TypeScript.

**Upgrading TanStack Start.** Its Solid 2 version is a release candidate, on npm's `rc` tag (`latest` is for Solid 1), so `@tanstack/solid-start` and `@tanstack/solid-router` are pinned to exact versions. Upgrade both together, and set the `@tanstack/router-core` override to the version they depend on (`npm view @tanstack/solid-router@rc dependencies`): two copies of it would both end up in the browser. The `solid-js` overrides are for packages the release candidate lists but doesn't use; drop them once it no longer does.

## Family tree

`/family-tree` is an interactive tree of the Long and Hubbert families. Nothing on the site links to it and it asks search engines not to list it, but anyone with the URL can open it.

Its people are in `content/family.json`. This repository is public, so **leave out birth dates and places for anyone living**: with `"living": true` and no `born`, their card says "Private".

- `rootId` is John and `spouseId` is Erika; the headings use their first names. Everyone in `people` must be one of them, an ancestor of one of them, or one of their children.
- `parents` lists ids, father first. The couple's children have both of them as `parents` and the `children` branch, oldest first. Marriages and other children go in `unions`.
- `evidence` is `records` (named in an indexed record), `shared-tree` (only in FamilySearch's shared tree), `theory` (fits the evidence but not proven), `family` (told by family) or `unknown`.
- `burial`, `occupation`, `summary`, `story`, `events` (oldest first), `note` and `sources` are optional.

A misspelled field or unknown id stops the page with an error naming the problem.

## Project Structure

```
├── content/
│   ├── family.json     # The people in the family tree
│   └── posts/          # The Markdown the import script read (removable)
├── scripts/
│   └── import-markdown-to-zelto.mjs
├── src/
│   ├── components/
│   │   └── family-tree/  # The /family-tree page
│   ├── lib/
│   │   ├── family-tree/  # Its data schema, layout and dates
│   │   ├── posts.ts    # Posts from Zelto's Content API
│   │   ├── zelto.ts  # Server-side Zelto client
│   │   └── zelto.gen.ts  # Generated by npm run typegen
│   └── routes/
│       ├── __root.tsx  # Root layout with navigation
│       ├── index.tsx   # Home page
│       ├── family-tree.tsx  # Family tree (unlisted)
│       └── blog/
│           ├── index.tsx    # Blog listing
│           └── $slug.tsx    # Individual post
├── zelto.config.ts   # typegen settings
├── vite.config.ts      # Vite + TanStack Start config
└── package.json
```

## Deployment

The blog needs a host that runs TanStack Start's server (for example Vercel or Netlify with their TanStack Start support), with `ZELTO_URL` and `ZELTO_TOKEN` set in its environment.

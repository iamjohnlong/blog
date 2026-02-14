# Blog

A static blog built with TanStack Start and Markdown.

## Features

- **Markdown blog posts** with frontmatter metadata
- **Static HTML generation** for production builds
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

This generates static HTML files in `dist/client/` that can be deployed to any static hosting service.

## Adding Blog Posts

Create markdown files in `content/posts/` with frontmatter:

```markdown
---
title: Your Post Title
date: 2026-02-14
description: A brief description of your post
---

# Your Post Title

Your content here...
```

The slug is derived from the filename (e.g., `my-post.md` → `/blog/my-post`).

## Project Structure

```
├── content/
│   └── posts/          # Markdown blog posts
├── src/
│   ├── lib/
│   │   └── posts.ts    # Markdown processing utilities
│   └── routes/
│       ├── __root.tsx  # Root layout with navigation
│       ├── index.tsx   # Home page
│       └── blog/
│           ├── index.tsx    # Blog listing
│           └── $slug.tsx    # Individual post
├── vite.config.ts      # Vite + TanStack Start config
└── package.json
```

## Deployment

The `dist/client/` directory contains static HTML that can be deployed to:

- Cloudflare Pages
- Netlify
- Vercel (static export)
- GitHub Pages
- Any static file server

---
title: Getting Started with TanStack Start
date: 2026-02-13
description: A guide to building static blogs with TanStack Start and markdown
image: https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&h=400&fit=crop
---

# Getting Started with TanStack Start

TanStack Start is a powerful full-stack framework that makes building modern web applications simple.

## Installation

Create a new project:

```bash
npx @tanstack/cli create my-app
```

## File-Based Routing

Routes are created automatically based on your file structure:

```
src/routes/
├── __root.tsx
├── index.tsx
├── blog/
│   ├── index.tsx
│   └── $slug.tsx
```

## Static Generation

For production, TanStack Start can pre-render pages to static HTML, perfect for blogs and documentation sites.

## Markdown Support

With a bit of configuration, you can load markdown files with frontmatter and render them as blog posts.

Happy coding!

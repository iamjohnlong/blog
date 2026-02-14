import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { remark } from 'remark'
import html from 'remark-html'
import gfm from 'remark-gfm'

export interface GalleryImage {
  src: string
  alt?: string
  caption?: string
}

export interface PostMeta {
  slug: string
  title: string
  date: string
  description: string
  image?: string
}

export interface Post extends PostMeta {
  content: string
  galleries?: Record<string, GalleryImage[]>
}

const postsDirectory = path.join(process.cwd(), 'content/posts')

export function getPostSlugs(): string[] {
  const files = fs.readdirSync(postsDirectory)
  return files
    .filter((file) => file.endsWith('.md'))
    .map((file) => file.replace(/\.md$/, ''))
}

export function getPostBySlug(slug: string): Post {
  const fullPath = path.join(postsDirectory, `${slug}.md`)
  const fileContents = fs.readFileSync(fullPath, 'utf8')
  const { data, content } = matter(fileContents)

  // Parse galleries from frontmatter
  const galleries: Record<string, GalleryImage[]> = {}
  if (data.galleries && typeof data.galleries === 'object') {
    for (const [key, value] of Object.entries(data.galleries)) {
      if (Array.isArray(value)) {
        galleries[key] = value.map((img: string | GalleryImage) => {
          if (typeof img === 'string') {
            return { src: img }
          }
          return img
        })
      }
    }
  }

  return {
    slug,
    title: data.title ?? slug,
    date: data.date?.toISOString?.().split('T')[0] ?? data.date ?? '',
    description: data.description ?? '',
    image: data.image,
    content,
    galleries: Object.keys(galleries).length > 0 ? galleries : undefined,
  }
}

export async function getPostWithHtml(slug: string): Promise<Post & { html: string }> {
  const post = getPostBySlug(slug)
  const processed = await remark().use(gfm).use(html).process(post.content)
  return {
    ...post,
    html: processed.toString(),
  }
}

export function getAllPosts(): PostMeta[] {
  const slugs = getPostSlugs()
  const posts = slugs
    .map((slug) => {
      const { content, galleries, ...meta } = getPostBySlug(slug)
      return meta
    })
    .sort((a, b) => (a.date > b.date ? -1 : 1))
  return posts
}

import { notFound } from '@tanstack/react-router'
import { remark } from 'remark'
import html from 'remark-html'
import gfm from 'remark-gfm'
import { graphql } from './tessera.gen'
import { tessera, tesseraFor } from './tessera'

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

const POST_LIST = graphql(`query PostList {
  posts(orderBy: date_DESC, first: 100) {
    slug title date description
    coverImage { url }
  }
}`)

const POST_BY_SLUG = graphql(`query PostBySlug($slug: String!) {
  post(where: { slug: $slug }) {
    slug title date description body
    coverImage { url }
    galleries { name images { caption image { url alt } } }
  }
}`)

interface PostFields {
  slug: string | null
  title: string | null
  date: string | null
  description: string | null
  coverImage: { url: string | null } | null
}

function toMeta(post: PostFields): PostMeta {
  const slug = post.slug ?? ''
  return {
    slug,
    title: post.title ?? slug,
    date: post.date ?? '',
    description: post.description ?? '',
    image: post.coverImage?.url ?? undefined,
  }
}

export async function getPostSlugs(): Promise<string[]> {
  return (await getAllPosts()).map((post) => post.slug)
}

/**
 * A post from Tessera: the published one, or its draft with a Studio preview token. Throws
 * notFound() for an unknown slug.
 */
export async function getPostBySlug(slug: string, preview?: string): Promise<Post> {
  const { post } = await tesseraFor(preview).request(POST_BY_SLUG, { slug })
  if (!post) throw notFound()

  const galleries: Record<string, GalleryImage[]> = {}
  for (const gallery of post.galleries ?? []) {
    if (!gallery.name) continue
    galleries[gallery.name] = (gallery.images ?? []).flatMap(({ image, caption }) =>
      image?.url
        ? [{ src: image.url, alt: image.alt ?? undefined, caption: caption ?? undefined }]
        : [],
    )
  }

  return {
    ...toMeta(post),
    content: post.body ?? '',
    galleries: Object.keys(galleries).length > 0 ? galleries : undefined,
  }
}

export async function getPostWithHtml(
  slug: string,
  preview?: string,
): Promise<Post & { html: string }> {
  const post = await getPostBySlug(slug, preview)
  const processed = await remark().use(gfm).use(html).process(post.content)
  return {
    ...post,
    html: processed.toString(),
  }
}

export async function getAllPosts(): Promise<PostMeta[]> {
  const { posts } = await tessera().request(POST_LIST)
  return posts.map(toMeta)
}

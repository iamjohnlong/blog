import { For, Show } from 'solid-js'
import { createFileRoute, Link } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'
import { shortCacheMiddleware } from '@/lib/zelto'
import { getAllPosts, type PostMeta } from '@/lib/posts'

const getPosts = createServerFn({ method: 'GET' })
  .middleware([shortCacheMiddleware])
  .handler(async (): Promise<PostMeta[]> => {
    return getAllPosts()
  })

export const Route = createFileRoute('/blog/')({
  loader: () => getPosts(),
  head: () => ({
    meta: [{ title: 'Blog' }],
  }),
  component: BlogIndex,
})

/** About as many rows as a first screen shows; the images of the rest load as they come near. */
const FIRST_SCREEN = 4

function BlogIndex() {
  const posts = Route.useLoaderData()

  return (
    <div class="min-h-screen px-6 pb-24 pt-20 animate-in fade-in duration-700 ease-out motion-reduce:animate-none">
      <div class="mx-auto max-w-3xl">
        <header class="mb-14">
          <h1 class="text-4xl font-semibold tracking-tight text-foreground md:text-5xl">Blog</h1>
          <p class="mt-4 text-muted-foreground">
            Stories, code &amp; far-off places.{' '}
            <span class="font-mono text-sm text-muted-foreground/70">
              {posts().length} {posts().length === 1 ? 'post' : 'posts'}
            </span>
          </p>
        </header>

        <Show
          when={posts().length > 0}
          fallback={
            <p class="rounded-lg border border-dashed border-border p-8 text-muted-foreground">
              Nothing published yet.
            </p>
          }
        >
          <ol class="divide-y divide-border border-y border-border">
            <For each={posts()}>{(post, i) => <PostRow post={post} index={i()} />}</For>
          </ol>
        </Show>
      </div>
    </div>
  )
}

function PostRow(props: { post: PostMeta; index: number }) {
  return (
    <li>
      <Link
        to="/blog/$slug"
        params={{ slug: props.post.slug }}
        class="group grid gap-5 py-8 sm:grid-cols-[1fr_10rem] sm:gap-8"
      >
        <div>
          <time datetime={props.post.date} class="font-mono text-xs text-muted-foreground/70">
            {props.post.date}
          </time>
          <h2 class="mt-2 text-xl font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
            {props.post.title}
          </h2>
          <Show when={props.post.description}>
            <p class="mt-2 leading-relaxed text-muted-foreground">{props.post.description}</p>
          </Show>
        </div>
        <Show when={props.post.image}>
          <div class="relative aspect-video overflow-hidden rounded-lg bg-muted sm:self-center">
            <img
              src={props.post.image}
              alt=""
              loading={props.index < FIRST_SCREEN ? 'eager' : 'lazy'}
              fetchpriority={props.index === 0 ? 'high' : 'auto'}
              class="absolute inset-0 size-full object-cover opacity-90 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
            />
          </div>
        </Show>
      </Link>
    </li>
  )
}

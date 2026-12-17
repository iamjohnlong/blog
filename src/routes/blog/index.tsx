import { createFileRoute, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { shortCacheMiddleware } from '@/lib/tessera'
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

function BlogIndex() {
  const posts = Route.useLoaderData()

  return (
    <div className="min-h-screen px-6 pb-24 pt-20 animate-in fade-in duration-700 ease-out motion-reduce:animate-none">
      <div className="mx-auto max-w-3xl">
        <header className="mb-14">
          <h1 className="text-4xl font-semibold tracking-tight text-foreground md:text-5xl">Blog</h1>
          <p className="mt-4 text-muted-foreground">
            Stories, code &amp; far-off places.{' '}
            <span className="font-mono text-sm text-muted-foreground/70">
              {posts.length} {posts.length === 1 ? 'post' : 'posts'}
            </span>
          </p>
        </header>

        {posts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-8 text-muted-foreground">
            Nothing published yet.
          </p>
        ) : (
          <ol className="divide-y divide-border border-y border-border">
            {posts.map((post) => (
              <PostRow key={post.slug} post={post} />
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

function PostRow({ post }: { post: PostMeta }) {
  return (
    <li>
      <Link
        to="/blog/$slug"
        params={{ slug: post.slug }}
        className="group grid gap-5 py-8 sm:grid-cols-[1fr_10rem] sm:gap-8"
      >
        <div>
          <time dateTime={post.date} className="font-mono text-xs text-muted-foreground/70">
            {post.date}
          </time>
          <h2 className="mt-2 text-xl font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
            {post.title}
          </h2>
          {post.description && <p className="mt-2 leading-relaxed text-muted-foreground">{post.description}</p>}
        </div>
        {post.image && (
          <div className="relative aspect-video overflow-hidden rounded-lg bg-muted sm:self-center">
            <img
              src={post.image}
              alt=""
              className="absolute inset-0 size-full object-cover opacity-90 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
            />
          </div>
        )}
      </Link>
    </li>
  )
}

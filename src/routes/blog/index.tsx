import { createFileRoute, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import { getAllPosts, type PostMeta } from '@/lib/posts'

const getPosts = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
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
    <div className="min-h-screen bg-slate-900 py-16 px-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-8">Blog</h1>
        <div className="space-y-8">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden hover:border-cyan-500/50 transition-colors"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: post.slug }}
                className="block"
              >
                {post.image && (
                  <img
                    src={post.image}
                    alt={post.title}
                    className="w-full h-48 object-cover"
                  />
                )}
                <div className="p-6">
                  <h2 className="text-2xl font-semibold text-white hover:text-cyan-400 transition-colors mb-2">
                    {post.title}
                  </h2>
                  <time className="text-sm text-gray-500 mb-3 block">
                    {post.date}
                  </time>
                  <p className="text-gray-400">{post.description}</p>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

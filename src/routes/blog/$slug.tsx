import { createFileRoute, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import { getPostWithHtml } from '@/lib/posts'
import { BlogContent } from '@/components/BlogContent'

const getPost = createServerFn({ method: 'GET' })
  .middleware([staticFunctionMiddleware])
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    return getPostWithHtml(slug)
  })

export const Route = createFileRoute('/blog/$slug')({
  loader: ({ params }) => getPost({ data: params.slug }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.title ?? 'Post' },
      { name: 'description', content: loaderData?.description ?? '' },
    ],
  }),
  component: BlogPost,
})

function BlogPost() {
  const post = Route.useLoaderData()

  return (
    <div className="min-h-screen bg-slate-900">
      <article className="max-w-3xl mx-auto px-6 pt-16">
        <Link
          to="/blog"
          className="text-cyan-400 hover:text-cyan-300 transition-colors mb-8 inline-block"
        >
          ← Back to blog
        </Link>
        {post.image && (
          <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen mb-8">
            <img
              src={post.image}
              alt={post.title}
              className="w-full h-[70vh] object-cover"
            />
          </div>
        )}
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-light tracking-tight text-white mb-4">{post.title}</h1>
          <time className="text-gray-500 text-sm tracking-widest uppercase">{post.date}</time>
        </header>
      </article>
      <BlogContent html={post.html} galleries={post.galleries} />
      <div className="pb-24" />
    </div>
  )
}

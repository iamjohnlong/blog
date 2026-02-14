import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { staticFunctionMiddleware } from "@tanstack/start-static-server-functions";
import { getPostWithHtml } from "@/lib/posts";
import { BlogContent } from "@/components/BlogContent";

const getPost = createServerFn({ method: "GET" })
  .middleware([staticFunctionMiddleware])
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    return getPostWithHtml(slug);
  });

export const Route = createFileRoute("/blog/$slug")({
  loader: ({ params }) => getPost({ data: params.slug }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.title ?? "Post" },
      { name: "description", content: loaderData?.description ?? "" },
    ],
  }),
  component: BlogPost,
});

function BlogPost() {
  const post = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-slate-900">
      <article className="max-w-3xl mx-auto pb-16">
        {post.image && (
          <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen">
            <img
              src={post.image}
              alt={post.title}
              className="w-full h-[70vh] object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-8 md:p-16 max-w-4xl">
              <h1 className="text-4xl md:text-6xl font-light tracking-tight text-white mb-4">
                {post.title}
              </h1>
              {post.description && (
                <p className="text-lg md:text-xl text-white/80 font-light mb-4 max-w-2xl">
                  {post.description}
                </p>
              )}
              <time className="text-white/50 text-sm tracking-widest uppercase">
                {post.date}
              </time>
            </div>
          </div>
        )}
        {!post.image && (
          <header className="mb-12">
            <h1 className="text-4xl md:text-5xl font-light tracking-tight text-white mb-4">
              {post.title}
            </h1>
            {post.description && (
              <p className="text-lg text-gray-400 font-light mb-4">
                {post.description}
              </p>
            )}
            <time className="text-gray-500 text-sm tracking-widest uppercase">
              {post.date}
            </time>
          </header>
        )}
      </article>
      <BlogContent html={post.html} galleries={post.galleries} />
      <div className="pb-24" />
    </div>
  );
}

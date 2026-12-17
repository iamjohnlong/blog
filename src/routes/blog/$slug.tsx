import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { shortCacheMiddleware } from "@/lib/tessera";
import { getPostWithHtml } from "@/lib/posts";
import { BlogContent } from "@/components/BlogContent";
import { ReadingProgress } from "@/components/ReadingProgress";
import { readingMinutes } from "@/lib/utils";

const getPost = createServerFn({ method: "GET" })
  .middleware([shortCacheMiddleware])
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
    <div className="min-h-screen animate-in fade-in duration-700 ease-out motion-reduce:animate-none">
      <ReadingProgress />
      <header className="mx-auto max-w-3xl px-6 pt-16">
        <Link
          to="/blog"
          className="group mb-12 inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="transition-transform group-hover:-translate-x-0.5">←</span> blog
        </Link>
        <p className="mb-4 font-mono text-xs text-muted-foreground/70">
          <time dateTime={post.date}>{post.date}</time>
          <span className="mx-2">·</span>
          {readingMinutes(post.content)} min read
        </p>
        <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight text-foreground md:text-5xl">
          {post.title}
        </h1>
        {post.description && (
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground md:text-xl">{post.description}</p>
        )}
      </header>

      {post.image && (
        <div className="mx-auto mt-12 max-w-5xl px-6">
          <div className="relative aspect-[21/9] overflow-hidden rounded-xl bg-muted">
            <img src={post.image} alt={post.title} className="absolute inset-0 size-full object-cover" />
          </div>
        </div>
      )}

      <div className="pt-6">
        <BlogContent html={post.html} galleries={post.galleries} />
      </div>

      <div className="mx-auto max-w-3xl px-6 pb-24 pt-8">
        <div className="border-t border-border pt-8">
          <Link
            to="/blog"
            className="group inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="transition-transform group-hover:-translate-x-0.5">←</span> all posts
          </Link>
        </div>
      </div>
    </div>
  );
}

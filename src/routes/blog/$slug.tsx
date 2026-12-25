import { Show } from "solid-js";
import { createFileRoute, Link } from "@tanstack/solid-router";
import { createServerFn } from "@tanstack/solid-start";
import { shortCacheMiddleware } from "@/lib/zelto";
import { getPostWithHtml } from "@/lib/posts";
import { BlogContent } from "@/components/BlogContent";
import { ReadingProgress } from "@/components/ReadingProgress";

const getPost = createServerFn({ method: "GET" })
  .middleware([shortCacheMiddleware])
  .validator((input: { slug: string; preview?: string }) => input)
  .handler(async ({ data }) => {
    return getPostWithHtml(data.slug, data.preview);
  });

export const Route = createFileRoute("/blog/$slug")({
  // `?preview=<token>`: the Studio's preview (Settings → Previews), which shows the draft.
  validateSearch: (search: Record<string, unknown>): { preview?: string } =>
    typeof search.preview === "string" && search.preview ? { preview: search.preview } : {},
  loaderDeps: ({ search }) => ({ preview: search.preview }),
  loader: ({ params, deps }) => getPost({ data: { slug: params.slug, preview: deps.preview } }),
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
    <div class="min-h-screen animate-in fade-in duration-700 ease-out motion-reduce:animate-none">
      <ReadingProgress />
      <header class="mx-auto max-w-3xl px-6 pt-16">
        <Link
          to="/blog"
          class="group mb-12 inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <span class="transition-transform group-hover:-translate-x-0.5">←</span> blog
        </Link>
        <p class="mb-4 font-mono text-xs text-muted-foreground/70">
          <time datetime={post().date}>{post().date}</time>
          <span class="mx-2">·</span>
          {post().minutes} min read
        </p>
        <h1 class="text-4xl font-semibold leading-[1.15] tracking-tight text-foreground md:text-5xl">
          {post().title}
        </h1>
        <Show when={post().description}>
          <p class="mt-5 text-lg leading-relaxed text-muted-foreground md:text-xl">{post().description}</p>
        </Show>
      </header>

      <Show when={post().image}>
        <div class="mx-auto mt-12 max-w-5xl px-6">
          <div class="relative aspect-[21/9] overflow-hidden rounded-xl bg-muted">
            <img
              src={post().image}
              alt={post().title}
              fetchpriority="high"
              class="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
      </Show>

      <div class="pt-6">
        <BlogContent html={post().html} galleries={post().galleries} />
      </div>

      <div class="mx-auto max-w-3xl px-6 pb-24 pt-8">
        <div class="border-t border-border pt-8">
          <Link
            to="/blog"
            class="group inline-flex items-center gap-1.5 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <span class="transition-transform group-hover:-translate-x-0.5">←</span> all posts
          </Link>
        </div>
      </div>
    </div>
  );
}

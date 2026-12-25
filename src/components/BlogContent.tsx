import { createMemo, For, lazy } from "solid-js";

// Its own chunk: posts without a gallery don't download the carousel and its WebGL renderer.
const StickyImageSection = lazy(() => import("./StickyImageSection"), {
  export: "StickyImageSection",
});

interface BlogContentProps {
  html: string;
  galleries?: Record<
    string,
    Array<{ src: string; alt?: string; caption?: string }>
  >;
}

interface ContentBlock {
  type: "text";
  html: string;
}

interface GalleryBlock {
  type: "gallery";
  galleryId: string;
  images: Array<{ src: string; alt?: string; caption?: string }>;
  sectionHtml: string;
}

type Block = ContentBlock | GalleryBlock;

const PROSE_CLASSES = [
  "prose prose-invert max-w-none text-[1.0625rem] leading-8",
  "prose-headings:font-semibold prose-headings:tracking-tight prose-headings:text-foreground",
  "prose-h1:text-3xl prose-h2:text-2xl prose-h2:mt-14 prose-h3:text-xl",
  "prose-p:text-foreground/80 prose-li:text-foreground/80 prose-strong:text-foreground",
  "prose-a:text-primary prose-a:underline prose-a:decoration-primary/40 prose-a:underline-offset-4 hover:prose-a:decoration-primary",
  "prose-code:font-normal prose-code:text-[0.875em] prose-code:text-primary prose-code:bg-muted prose-code:rounded prose-code:px-1.5 prose-code:py-0.5 prose-code:before:content-none prose-code:after:content-none",
  "prose-pre:bg-card prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-pre:text-sm",
  "prose-blockquote:border-l-primary/50 prose-blockquote:not-italic prose-blockquote:font-normal prose-blockquote:text-muted-foreground",
  "prose-img:rounded-lg prose-hr:border-border",
].join(" ");

/**
 * Parses HTML into blocks using explicit [section:gallery-id]...[/section] markers.
 *
 * Markdown syntax:
 *   [section:landscapes]
 *   ## Heading
 *   Text that scrolls alongside the landscapes gallery...
 *   [/section]
 *
 * Content outside sections renders as normal centered prose.
 * The old [gallery:id] syntax still works as a fallback — it pairs
 * with any preceding text (up to the previous section/gallery).
 */
function cleanHtml(s: string): string {
  return s.replace(/<p>\s*<\/p>/g, "").trim();
}

function parseBlocks(
  html: string,
  galleries: Record<
    string,
    Array<{ src: string; alt?: string; caption?: string }>
  >,
): Block[] {
  // Split on [section:id], [/section], and legacy [gallery:id]
  const pattern =
    /(?:<p>\s*)?(?:(\[section:([\w-]+)\])|(\[\/section\])|(\[gallery:[\w-]+\]))(?:\s*<\/p>)?/g;
  const blocks: Block[] = [];
  let pendingHtml = "";
  let inSection: string | null = null;
  let sectionHtml = "";
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const before = html.slice(lastIndex, match.index);
    lastIndex = match.index + match[0].length;

    // Groups: match[1] = [section:id], match[2] = id, match[3] = [/section], match[4] = [gallery:id]
    const sectionId = match[2];
    const isClose = !!match[3];
    const legacyGallery = match[4];
    // Opening a section: [section:gallery-id]
    if (sectionId) {
      // Flush any text before this section
      if (before.trim()) {
        if (inSection) {
          sectionHtml += before;
        } else {
          pendingHtml += before;
          if (pendingHtml.trim()) {
            blocks.push({ type: "text", html: cleanHtml(pendingHtml) });
            pendingHtml = "";
          }
        }
      }
      inSection = sectionId;
      sectionHtml = "";
      continue;
    }
    // Closing a section: [/section]
    if (isClose) {
      if (inSection) {
        sectionHtml += before;
        const images = galleries[inSection];
        if (images) {
          blocks.push({
            type: "gallery",
            galleryId: inSection,
            images,
            sectionHtml: cleanHtml(sectionHtml),
          });
        } else {
          // No gallery found — render section content as text
          if (sectionHtml.trim()) {
            blocks.push({ type: "text", html: cleanHtml(sectionHtml) });
          }
        }
        inSection = null;
        sectionHtml = "";
      }
      continue;
    }
    // Legacy [gallery:id] fallback (outside a section)
    if (legacyGallery && !inSection) {
      pendingHtml += before;
      const galleryId = legacyGallery.match(/\[gallery:([\w-]+)\]/)![1];
      const images = galleries[galleryId];
      if (images) {
        blocks.push({
          type: "gallery",
          galleryId,
          images,
          sectionHtml: cleanHtml(pendingHtml),
        });
        pendingHtml = "";
      }
      continue;
    }
    // Legacy [gallery:id] inside a section — ignore, treat as text
    if (inSection) {
      sectionHtml += before + match[0];
    }
  }

  // Remaining content after last match
  const tail = html.slice(lastIndex);
  if (inSection) {
    sectionHtml += tail;
    // Unclosed section — flush as text
    if (sectionHtml.trim()) {
      blocks.push({ type: "text", html: cleanHtml(sectionHtml) });
    }
  } else {
    pendingHtml += tail;
    if (pendingHtml.trim()) {
      blocks.push({ type: "text", html: cleanHtml(pendingHtml) });
    }
  }

  return blocks;
}

export function BlogContent(props: BlogContentProps) {
  const blocks = createMemo(() =>
    parseBlocks(props.html, props.galleries ?? {}),
  );

  return (
    <div>
      <For each={blocks()}>
        {(block, i) =>
          block.type === "gallery" ? (
            <StickyImageSection
              images={block.images}
              content={block.sectionHtml}
              zBase={i()}
            />
          ) : (
            <div
              class="relative bg-background"
              style={{ "z-index": 100 + i() }}
            >
              <div class="max-w-3xl mx-auto px-6 py-8">
                <div class={PROSE_CLASSES} innerHTML={block.html} />
              </div>
            </div>
          )
        }
      </For>
    </div>
  );
}

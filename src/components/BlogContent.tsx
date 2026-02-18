import { StickyImageSection } from "./StickyImageSection";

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

const PROSE_CLASSES =
  "prose prose-invert prose-cyan max-w-none text-lg prose-headings:text-white prose-p:text-gray-300 prose-a:text-cyan-400 prose-a:no-underline hover:prose-a:underline prose-strong:text-white prose-code:text-cyan-400 prose-code:bg-slate-800 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-pre:bg-slate-800 prose-pre:border prose-pre:border-slate-700 prose-li:text-gray-300";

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

export function BlogContent({ html, galleries = {} }: BlogContentProps) {
  const blocks = parseBlocks(html, galleries);
  let galleryIndex = 0;

  return (
    <div>
      {blocks.map((block, i) => {
        if (block.type === "gallery") {
          const reverse = galleryIndex % 2 === 1;
          galleryIndex++;
          return (
            <div key={`gallery-${block.galleryId}`}>
              <StickyImageSection
                images={block.images}
                content={block.sectionHtml}
                reverse={reverse}
                zBase={i}
              />
            </div>
          );
        }

        return (
          <div key={`text-${i}`} className="relative bg-slate-900" style={{ zIndex: 100 + i }}>
            <div className="max-w-3xl mx-auto px-6 py-8">
              <div
                className={PROSE_CLASSES}
                dangerouslySetInnerHTML={{ __html: block.html }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

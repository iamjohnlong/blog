import { StickyImageSection } from './StickyImageSection'

interface BlogContentProps {
  html: string
  galleries?: Record<string, Array<{ src: string; alt?: string; caption?: string }>>
}

interface ContentBlock {
  type: 'text'
  html: string
}

interface GalleryBlock {
  type: 'gallery'
  galleryId: string
  images: Array<{ src: string; alt?: string; caption?: string }>
  precedingHtml: string
}

type Block = ContentBlock | GalleryBlock

export function BlogContent({ html, galleries = {} }: BlogContentProps) {
  const parts = html.split(/(\[gallery:[\w-]+\])/g)

  // Group content into blocks: text-only blocks, or gallery blocks paired with preceding text
  const blocks: Block[] = []
  let pendingHtml = ''

  for (const part of parts) {
    const galleryMatch = part.match(/\[gallery:([\w-]+)\]/)
    if (galleryMatch) {
      const galleryId = galleryMatch[1]
      const images = galleries[galleryId]
      if (images) {
        blocks.push({
          type: 'gallery',
          galleryId,
          images,
          precedingHtml: pendingHtml,
        })
        pendingHtml = ''
      }
    } else {
      pendingHtml += part
    }
  }

  // Any trailing text after the last gallery
  if (pendingHtml.trim()) {
    blocks.push({ type: 'text', html: pendingHtml })
  }

  let galleryIndex = 0

  return (
    <div>
      {blocks.map((block, i) => {
        if (block.type === 'gallery') {
          const reverse = galleryIndex % 2 === 1
          galleryIndex++
          return (
            <StickyImageSection
              key={`gallery-${block.galleryId}`}
              images={block.images}
              content={block.precedingHtml}
              reverse={reverse}
            />
          )
        }

        return (
          <div key={`text-${i}`} className="max-w-3xl mx-auto px-6">
            <div
              className="prose prose-invert prose-cyan max-w-none prose-headings:text-white prose-p:text-gray-300 prose-a:text-cyan-400 prose-a:no-underline hover:prose-a:underline prose-strong:text-white prose-code:text-cyan-400 prose-code:bg-slate-800 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-pre:bg-slate-800 prose-pre:border prose-pre:border-slate-700 prose-li:text-gray-300"
              dangerouslySetInnerHTML={{ __html: block.html }}
            />
          </div>
        )
      })}
    </div>
  )
}

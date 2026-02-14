import { useEffect, useRef, useState } from 'react'

interface StickyImageSectionProps {
  images: Array<{
    src: string
    alt?: string
    caption?: string
  }>
  content: string
  reverse?: boolean
}

export function StickyImageSection({
  images,
  content,
  reverse = false,
}: StickyImageSectionProps) {
  const textColRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const textCol = textColRef.current
    if (!textCol || images.length <= 1) return

    const markers = textCol.querySelectorAll<HTMLElement>('[data-image-index]')
    if (markers.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(
              (entry.target as HTMLElement).dataset.imageIndex,
            )
            if (!isNaN(idx)) setActiveIndex(idx)
          }
        }
      },
      { rootMargin: '-30% 0px -30% 0px', threshold: 0 },
    )

    markers.forEach((m) => observer.observe(m))
    return () => observer.disconnect()
  }, [images.length])

  return (
    <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen my-0">
      <div
        className={`grid grid-cols-1 ${
          reverse
            ? 'md:grid-cols-[1fr_2fr]'
            : 'md:grid-cols-[2fr_1fr]'
        }`}
      >
        {/* Image column — sticky, 16:9 aspect ratio */}
        <div
          className={`relative ${reverse ? 'md:order-2' : 'md:order-1'}`}
        >
          <div className="md:sticky md:top-0 md:self-start">
            <div className="relative w-full aspect-video overflow-hidden">
              {images.map((image, i) => (
                <div
                  key={i}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                    i === activeIndex ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <img
                    src={image.src}
                    alt={image.alt || image.caption || `Image ${i + 1}`}
                    className="w-full h-full object-cover"
                    loading={i === 0 ? 'eager' : 'lazy'}
                  />
                  {/* Subtle gradient for caption readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                </div>
              ))}
              {/* Caption */}
              {images[activeIndex]?.caption && (
                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 z-10">
                  <p className="text-white/90 text-sm md:text-base font-light tracking-wide transition-opacity duration-500">
                    {images[activeIndex].caption}
                  </p>
                </div>
              )}
              {/* Image counter */}
              {images.length > 1 && (
                <div className="absolute top-4 right-4 z-10">
                  <span className="text-white/60 text-xs font-mono tracking-widest">
                    {String(activeIndex + 1).padStart(2, '0')}{' '}
                    <span className="text-white/30">/</span>{' '}
                    {String(images.length).padStart(2, '0')}
                  </span>
                </div>
              )}
              {/* Progress dots */}
              {images.length > 1 && (
                <div className="absolute bottom-6 right-6 md:bottom-8 md:right-8 z-10 flex gap-1.5">
                  {images.map((_, i) => (
                    <div
                      key={i}
                      className={`h-1 rounded-full transition-all duration-500 ${
                        i === activeIndex
                          ? 'bg-white w-6'
                          : 'bg-white/30 w-1.5'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Text column with scroll markers */}
        <div
          ref={textColRef}
          className={`relative px-6 md:px-12 lg:px-20 py-16 md:py-24 ${
            reverse ? 'md:order-1' : 'md:order-2'
          }`}
        >
          {/* Invisible scroll trigger zones — evenly divide the text column */}
          {images.length > 1 &&
            images.map((_, i) => (
              <div
                key={`marker-${i}`}
                data-image-index={i}
                className="pointer-events-none absolute left-0 right-0"
                style={{
                  top: `${(i / images.length) * 100}%`,
                  height: `${100 / images.length}%`,
                }}
                aria-hidden="true"
              />
            ))}
          <div
            className="prose prose-invert prose-cyan max-w-xl mx-auto prose-headings:text-white prose-p:text-gray-300 prose-a:text-cyan-400 prose-strong:text-white prose-li:text-gray-300 prose-headings:font-light prose-headings:tracking-tight prose-h2:text-3xl md:prose-h2:text-4xl"
            dangerouslySetInnerHTML={{ __html: content }}
          />
        </div>
      </div>
    </div>
  )
}

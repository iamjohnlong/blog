import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";

interface StickyImageSectionProps {
  images: Array<{
    src: string;
    alt?: string;
    caption?: string;
  }>;
  content: string;
  reverse?: boolean;
}

const PROSE_CLASSES =
  "prose prose-invert prose-cyan max-w-xl mx-auto text-lg prose-headings:text-white prose-p:text-gray-300 prose-a:text-cyan-400 prose-strong:text-white prose-li:text-gray-300 prose-headings:font-light prose-headings:tracking-tight prose-h2:text-3xl md:prose-h2:text-4xl";

export function StickyImageSection({
  images,
  content,
  reverse = false,
}: StickyImageSectionProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    dragFree: true,
    containScroll: "trimSnaps",
    align: "start",
  });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    onSelect();
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen my-0">
      <div
        className={`grid grid-cols-1 ${
          reverse ? "md:grid-cols-[2fr_3fr]" : "md:grid-cols-[3fr_2fr]"
        }`}
      >
        {/* Image column — sticky, drag-free carousel */}
        <div className={`relative ${reverse ? "md:order-2" : "md:order-1"}`}>
          <div className="md:sticky md:top-0 md:h-screen md:flex md:items-center">
            <div
              className="w-full overflow-hidden cursor-grab active:cursor-grabbing"
              ref={emblaRef}
            >
              <div className="flex gap-2">
                {images.map((image, i) => (
                  <div key={i} className="relative flex-[0_0_90%] min-w-0">
                    <div className="relative aspect-[16/11] overflow-hidden">
                      <img
                        src={image.src}
                        alt={image.alt || image.caption || `Image ${i + 1}`}
                        className="w-full h-full object-cover"
                        loading={i === 0 ? "eager" : "lazy"}
                        draggable={false}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                      {image.caption && (
                        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 z-10">
                          <p className="text-white/90 text-sm font-light tracking-wide">
                            {image.caption}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Counter */}
            {images.length > 1 && (
              <div className="absolute top-4 right-4 z-10">
                <span className="text-white/60 text-xs font-mono tracking-widest">
                  {String(selectedIndex + 1).padStart(2, "0")}{" "}
                  <span className="text-white/30">/</span>{" "}
                  {String(images.length).padStart(2, "0")}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Text column */}
        <div
          className={`relative px-6 md:px-12 lg:px-12 md:py-4 ${
            reverse ? "md:order-1" : "md:order-2"
          }`}
        >
          <div
            className={PROSE_CLASSES}
            dangerouslySetInnerHTML={{ __html: content }}
          />
        </div>
      </div>
    </div>
  );
}

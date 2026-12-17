import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useTuning } from "@/lib/parallax-tuning";
import { useSliderGL } from "@/hooks/useSliderGL";
import { useWheelNavigation } from "@/hooks/useWheelNavigation";

interface StickyImageSectionProps {
  images: Array<{
    src: string;
    alt?: string;
    caption?: string;
  }>;
  content: string;
  zBase?: number;
}
const PROSE_CLASSES =
  "prose prose-invert text-xl prose-headings:text-foreground prose-p:text-foreground/90 prose-a:text-primary prose-strong:text-foreground prose-li:text-foreground/90 prose-headings:font-bold prose-headings:tracking-tight prose-h2:text-2xl md:prose-h2:text-3xl";

function Carousel({
  images,
  className,
  mode,
  style,
}: {
  images: StickyImageSectionProps["images"];
  className?: string;
  mode:
    | { type: "fullHeight"; teaserPx: number; gap: number }
    | { type: "aspect"; slideWidth: string; aspect: string; gap: string };
  style?: React.CSSProperties;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    dragFree: false,
    align: "start",
    duration: 38,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sources = useMemo(() => images.map((image) => image.src), [images]);
  useSliderGL(emblaApi, rootRef, canvasRef, sources);
  useWheelNavigation(emblaApi);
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
  const isFullHeight = mode.type === "fullHeight";
  const gapPx = isFullHeight ? mode.gap : 0;
  const slideStyle: React.CSSProperties = isFullHeight
    ? {
        flex: `0 0 calc(100vw - ${mode.teaserPx}px - ${gapPx}px)`,
        height: `100dvh`,
        marginRight: `${gapPx}px`,
      }
    : {
        flex: `0 0 ${mode.slideWidth}`,
      };
  return (
    <div ref={rootRef} className={className} style={style}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div
        className="relative w-full overflow-hidden cursor-grab active:cursor-grabbing"
        ref={emblaRef}
      >
        <div className="flex snap-x snap-mandatory">
          {images.map((image, i) => (
            <div
              key={i}
              className={`relative min-w-0 snap-center ${!isFullHeight ? mode.gap : ""}`}
              style={slideStyle}
            >
              <div
                data-slide-frame
                className={`relative overflow-hidden rounded-sm ${
                  isFullHeight ? "h-full" : `aspect-[${mode.aspect}]`
                }`}
              >
                {/* Hidden once the WebGL canvas draws this slide */}
                <div data-slide-media className="absolute inset-0">
                  <img
                    src={image.src}
                    alt={image.alt || image.caption || `Image ${i + 1}`}
                    className="w-full h-full object-cover"
                    loading={i === 0 ? "eager" : "lazy"}
                    draggable={false}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                </div>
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
      {images.length > 1 && (
        <div className="absolute top-4 right-4 md:top-6 md:right-8 z-10">
          <span className="text-white/60 text-xs font-mono tracking-widest">
            {String(selectedIndex + 1).padStart(2, "0")}{" "}
            <span className="text-white/30">/</span>{" "}
            {String(images.length).padStart(2, "0")}
          </span>
        </div>
      )}
    </div>
  );
}

export function StickyImageSection({
  images,
  content,
  zBase = 0,
}: StickyImageSectionProps) {
  const { values: t } = useTuning();
  return (
    <div className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen">
      {/* Text content — scrolls normally */}
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div
          className={PROSE_CLASSES}
          dangerouslySetInnerHTML={{ __html: content }}
        />
      </div>
      {/* Full-screen gallery — sticky so user can swipe through it */}
      <div style={{ height: "100dvh" }}>
        <Carousel
          images={images}
          className="sticky top-0 h-dvh"
          style={{ zIndex: zBase }}
          mode={{
            type: "fullHeight",
            teaserPx: t.desktopTeaserPx,
            gap: t.desktopGap,
          }}
        />
      </div>
    </div>
  );
}

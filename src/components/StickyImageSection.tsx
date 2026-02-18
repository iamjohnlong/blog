import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useTuning } from "@/lib/parallax-tuning";

interface StickyImageSectionProps {
  images: Array<{
    src: string;
    alt?: string;
    caption?: string;
  }>;
  content: string;
  reverse?: boolean;
  zBase?: number;
}
const PROSE_CLASSES =
  "prose prose-invert prose-cyan max-w-xl text-lg prose-headings:text-white prose-p:text-gray-100 prose-a:text-cyan-400 prose-strong:text-white prose-li:text-gray-100 prose-headings:font-light prose-headings:tracking-tight prose-h2:text-3xl md:prose-h2:text-4xl";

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
  const isFullHeight = mode.type === "fullHeight";
  const gapPx = isFullHeight ? mode.gap : 0;
  const slideStyle: React.CSSProperties = isFullHeight
    ? {
        flex: `0 0 calc(100vw - ${mode.teaserPx}px - ${gapPx}px)`,
        height: `calc(100dvh - ${gapPx * 2}px)`,
        marginRight: `${gapPx}px`,
      }
    : {
        flex: `0 0 ${mode.slideWidth}`,
      };
  return (
    <div className={className} style={style}>
      <div
        className="w-full overflow-hidden cursor-grab active:cursor-grabbing"
        ref={emblaRef}
      >
        <div className="flex">
          {images.map((image, i) => (
            <div
              key={i}
              className={`relative min-w-0 ${
                !isFullHeight ? mode.gap : ""
              }`}
              style={slideStyle}
            >
              <div
                className={`relative overflow-hidden rounded-sm ${
                  isFullHeight ? "h-full" : `aspect-[${mode.aspect}]`
                }`}
              >
                <img
                  src={image.src}
                  alt={image.alt || image.caption || `Image ${i + 1}`}
                  className="w-full h-full object-cover"
                  loading={i === 0 ? "eager" : "lazy"}
                  draggable={false}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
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
  reverse = false,
  zBase = 0,
}: StickyImageSectionProps) {
  const { values: t } = useTuning();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  // Store latest tuning values in a ref so the scroll handler always sees current values
  const tuningRef = useRef(t);
  tuningRef.current = t;
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const mq = window.matchMedia("(min-width: 768px)");
    if (!mq.matches) return;

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const rect = container.getBoundingClientRect();
        const vh = window.innerHeight;
        const fadeStart = vh * tuningRef.current.fadeStartVh;
        const fadeEnd = vh * tuningRef.current.fadeEndVh;
        if (rect.bottom >= fadeStart) {
          setScrollProgress(0);
        } else if (rect.bottom <= fadeEnd) {
          setScrollProgress(1);
        } else {
          const linear = 1 - (rect.bottom - fadeEnd) / (fadeStart - fadeEnd);
          const eased = linear * linear;
          setScrollProgress(eased);
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    const onChange = () => {
      if (!mq.matches) {
        setScrollProgress(0);
        window.removeEventListener("scroll", onScroll);
      }
    };
    mq.addEventListener("change", onChange);
    return () => {
      window.removeEventListener("scroll", onScroll);
      mq.removeEventListener("change", onChange);
    };
  }, []);
  const sectionId = `sticky-${zBase}`;

  return (
    <>
      {/* Scoped style for responsive negative bottom margin (can't do inline + media query) */}
      <style>{`
        @media (min-width: 768px) {
          [data-sticky-section="${sectionId}"] {
            margin-bottom: calc(-100dvh * ${t.overlapVh});
          }
        }
      `}</style>
      <div
        ref={containerRef}
        data-sticky-section={sectionId}
        className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen my-0"
      >
        {/* === DESKTOP: sticky full-width gallery, text overlaid with blur === */}
        <div
          className="hidden md:block"
          style={{ minHeight: `calc(100dvh * ${t.containerHeightVh})` }}
        >
          {/* Gallery — sticky behind scrolling text */}
          <Carousel
            images={images}
            className="sticky top-0 h-dvh flex items-center will-change-transform"
            style={{
              zIndex: zBase,
              opacity: 1 - scrollProgress,
              transform: `scale(${1 - scrollProgress * t.fadeScaleShrink}) translateY(${scrollProgress * t.fadeTranslateY}px)`,
              filter: `blur(${scrollProgress * t.fadeBlur}px)`,
            }}
            mode={{ type: "fullHeight", teaserPx: t.desktopTeaserPx, gap: t.desktopGap }}
          />
        {/* Text panel — scrolls naturally over the pinned gallery */}
          <div
            className="relative min-h-[100dvh] pb-24 pointer-events-none flex flex-col"
            style={{
              marginTop: `calc(-100dvh * ${t.textPullupVh})`,
              paddingTop: `calc(100dvh * ${t.textTopPadVh})`,
              zIndex: 100 + zBase,
            }}
          >
            <div
              className={`pointer-events-auto max-w-2xl flex-1 flex flex-col ${
                reverse ? "ml-auto mr-12 lg:mr-24" : "ml-12 lg:ml-24"
              }`}
            >
              <div className="bg-slate-900/70 backdrop-blur-xl rounded-lg p-8 lg:p-10 border border-white/5 shadow-2xl flex-1">
                <div
                  className={PROSE_CLASSES}
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              </div>
            </div>
          </div>
        </div>
      {/* === MOBILE: stacked — carousel then text === */}
        <div className="md:hidden">
          <Carousel
            images={images}
            className="relative"
            mode={{ type: "aspect", slideWidth: t.mobileSlideWidth, aspect: t.mobileAspect, gap: "gap-2" }}
          />
          <div className="px-6 py-8">
            <div
              className={PROSE_CLASSES}
              dangerouslySetInnerHTML={{ __html: content }}
            />
          </div>
        </div>
      </div>
    </>
  );
}

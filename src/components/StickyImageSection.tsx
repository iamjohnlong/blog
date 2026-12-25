import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import EmblaCarousel from "embla-carousel";
import { useTuning } from "@/lib/parallax-tuning";
import { drawSlides } from "@/lib/slider-canvas";
import { navigateByWheel } from "@/lib/wheel-navigation";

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

type CarouselMode =
  | { type: "fullHeight"; teaserPx: number; gap: number }
  | { type: "aspect"; slideWidth: string; aspect: string; gap: string };

function slideStyle(mode: CarouselMode): JSX.CSSProperties {
  if (mode.type === "aspect") return { flex: `0 0 ${mode.slideWidth}` };
  return {
    flex: `0 0 calc(100vw - ${mode.teaserPx}px - ${mode.gap}px)`,
    height: "100dvh",
    "margin-right": `${mode.gap}px`,
  };
}

function Carousel(props: {
  images: StickyImageSectionProps["images"];
  class?: string;
  mode: CarouselMode;
  style?: JSX.CSSProperties;
}) {
  const [selectedIndex, setSelectedIndex] = createSignal(0);
  let root!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  let viewport!: HTMLDivElement;

  onSettled(() => {
    const embla = EmblaCarousel(viewport, {
      loop: true,
      dragFree: false,
      align: "start",
      duration: 38,
    });
    embla.on("select", () => setSelectedIndex(embla.selectedScrollSnap()));
    const stopDrawing = drawSlides(
      embla,
      root,
      canvas,
      props.images.map((image) => image.src),
    );
    const stopWheel = navigateByWheel(embla);
    return () => {
      stopWheel();
      stopDrawing?.();
      embla.destroy();
    };
  });

  return (
    <div ref={root} class={props.class} style={props.style}>
      <canvas
        ref={canvas}
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div
        class="relative w-full overflow-hidden cursor-grab active:cursor-grabbing"
        ref={viewport}
      >
        <div class="flex snap-x snap-mandatory">
          <For each={props.images}>
            {(image, i) => (
              <div
                class={[
                  "relative min-w-0 snap-center",
                  props.mode.type === "aspect" && props.mode.gap,
                ]}
                style={slideStyle(props.mode)}
              >
                <div
                  data-slide-frame
                  class={[
                    "relative overflow-hidden rounded-sm",
                    props.mode.type === "aspect"
                      ? `aspect-[${props.mode.aspect}]`
                      : "h-full",
                  ]}
                >
                  {/* Hidden once the WebGL canvas draws this slide */}
                  <div data-slide-media class="absolute inset-0">
                    <img
                      src={image.src}
                      alt={image.alt || image.caption || `Image ${i() + 1}`}
                      class="w-full h-full object-cover"
                      loading={i() === 0 ? "eager" : "lazy"}
                      draggable="false"
                    />
                    <div class="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                  </div>
                  <Show when={image.caption}>
                    <div class="absolute bottom-0 left-0 right-0 p-4 md:p-6 z-10">
                      <p class="text-white/90 text-sm font-light tracking-wide">
                        {image.caption}
                      </p>
                    </div>
                  </Show>
                </div>
              </div>
            )}
          </For>
        </div>
      </div>
      <Show when={props.images.length > 1}>
        <div class="absolute top-4 right-4 md:top-6 md:right-8 z-10">
          <span class="text-white/60 text-xs font-mono tracking-widest">
            {String(selectedIndex() + 1).padStart(2, "0")}{" "}
            <span class="text-white/30">/</span>{" "}
            {String(props.images.length).padStart(2, "0")}
          </span>
        </div>
      </Show>
    </div>
  );
}

export function StickyImageSection(props: StickyImageSectionProps) {
  const { values: t } = useTuning();
  return (
    <div class="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] w-screen">
      {/* Text content — scrolls normally */}
      <div class="max-w-3xl mx-auto px-6 py-16">
        <div class={PROSE_CLASSES} innerHTML={props.content} />
      </div>
      {/* Full-screen gallery — sticky so user can swipe through it */}
      <div style={{ height: "100dvh" }}>
        <Carousel
          images={props.images}
          class="sticky top-0 h-dvh"
          style={{ "z-index": props.zBase ?? 0 }}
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

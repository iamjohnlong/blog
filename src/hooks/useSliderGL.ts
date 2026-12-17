import { useEffect, type RefObject } from "react";
import type { UseEmblaCarouselType } from "embla-carousel-react";
import { SliderRenderer, type SlideRect } from "@/lib/slider-gl";

type EmblaApi = UseEmblaCarouselType[1];

/** Velocity (canvas widths per 60Hz frame) that maps to full distortion is 1 / VELOCITY_GAIN. */
const VELOCITY_GAIN = 14;
const REVEAL_MS = 1400;
/** Fraction of the gallery that must be on screen before the reveal plays. */
const REVEAL_THRESHOLD = 0.35;

/** Frame-rate independent lerp factor for a per-60Hz-frame `rate`. */
function damp(rate: number, dt: number) {
  return 1 - Math.pow(1 - rate, dt);
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Draws the carousel slides on a WebGL2 canvas behind the Embla viewport.
 *
 * Slides are found by `[data-slide-frame]` (rect to draw) and
 * `[data-slide-media]` (DOM image, hidden once its texture is on the canvas).
 * Without WebGL2, with reduced motion, or for an image that cannot be
 * loaded cross-origin, the DOM image stays visible.
 */
export function useSliderGL(
  emblaApi: EmblaApi,
  rootRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  sources: readonly string[],
) {
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!emblaApi || !root || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const renderer = SliderRenderer.create(canvas);
    if (!renderer) return;

    const frames = Array.from(
      root.querySelectorAll<HTMLElement>("[data-slide-frame]"),
    );
    const media = frames.map((frame) =>
      frame.querySelector<HTMLElement>("[data-slide-media]"),
    );
    const rects: SlideRect[] = frames.map((_, index) => ({
      index,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
    }));
    const previousX = new Float64Array(frames.length);
    const abort = new AbortController();

    let raf = 0;
    let lastTime = 0;
    let hasPrevious = false;
    let velocity = 0;
    let press = 0;
    let pressTarget = 0;
    let reveal = 0;
    let revealStart = 0;
    let revealState: "pending" | "running" | "done" = "pending";
    let inView = false;
    let loading = false;
    let active = true;

    const hideMedia = (index: number) => {
      const el = media[index];
      if (el) el.style.opacity = "0";
    };

    const tick = (now: number) => {
      raf = 0;
      const box = canvas.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const dt = lastTime ? Math.min(now - lastTime, 64) / (1000 / 60) : 1;
      lastTime = now;

      // Embla's loop teleports single slides by the content width, so take
      // the smallest per-slide displacement as the carousel's movement.
      let dx = Infinity;
      for (let i = 0; i < frames.length; i++) {
        const r = frames[i].getBoundingClientRect();
        const x = r.left - box.left;
        if (hasPrevious) {
          const d = x - previousX[i];
          if (Math.abs(d) < Math.abs(dx)) dx = d;
        }
        previousX[i] = x;
        const rect = rects[i];
        rect.x = x;
        rect.y = r.top - box.top;
        rect.w = r.width;
        rect.h = r.height;
      }
      if (!Number.isFinite(dx)) dx = 0;
      hasPrevious = true;

      const target = Math.max(
        -1,
        Math.min(1, (dx / dt / box.width) * VELOCITY_GAIN),
      );
      velocity += (target - velocity) * damp(0.15, dt);
      press += (pressTarget - press) * damp(0.12, dt);
      if (revealState === "running") {
        reveal = easeOutCubic(Math.min(1, (now - revealStart) / REVEAL_MS));
        if (reveal >= 1) revealState = "done";
      }

      renderer.render(
        { width: box.width, height: box.height, velocity, press, reveal },
        rects,
      );
      for (let i = 0; i < frames.length; i++) {
        if (renderer.hasTexture(i)) hideMedia(i);
      }

      const settled =
        dx === 0 &&
        Math.abs(velocity) < 1e-3 &&
        Math.abs(press - pressTarget) < 1e-3 &&
        revealState !== "running";
      if (settled) {
        velocity = 0;
        press = pressTarget;
        lastTime = 0;
        hasPrevious = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (active && inView && !raf) raf = requestAnimationFrame(tick);
    };

    const startReveal = () => {
      if (revealState !== "pending") return;
      revealState = "running";
      revealStart = performance.now();
      wake();
    };

    const loadTextures = () => {
      if (loading) return;
      loading = true;
      sources.forEach((src, index) => {
        renderer.loadTexture(index, src, abort.signal).then(
          () => {
            if (!active) return;
            if (revealState === "pending") {
              // Already on screen with the DOM image showing: no wipe.
              if (inView) {
                revealState = "done";
                reveal = 1;
              } else {
                hideMedia(index);
              }
            }
            wake();
          },
          (error: unknown) => {
            // The DOM image stays visible for this slide.
            if (!abort.signal.aborted) console.warn(error);
          },
        );
      });
    };

    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadTextures();
      },
      { rootMargin: "100% 0px" },
    );
    nearObserver.observe(root);

    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (
          entry.intersectionRatio >= REVEAL_THRESHOLD &&
          frames.some((_, i) => renderer.hasTexture(i))
        ) {
          startReveal();
        }
        wake();
      },
      { threshold: [0, REVEAL_THRESHOLD] },
    );
    viewObserver.observe(root);

    const resizeObserver = new ResizeObserver(wake);
    resizeObserver.observe(canvas);

    const onPointerDown = () => {
      pressTarget = 1;
      wake();
    };
    const onPointerUp = () => {
      pressTarget = 0;
      wake();
    };
    emblaApi.on("scroll", wake);
    emblaApi.on("resize", wake);
    emblaApi.on("reInit", wake);
    emblaApi.on("pointerDown", onPointerDown);
    emblaApi.on("pointerUp", onPointerUp);

    const teardown = () => {
      if (!active) return;
      active = false;
      cancelAnimationFrame(raf);
      raf = 0;
      abort.abort();
      nearObserver.disconnect();
      viewObserver.disconnect();
      resizeObserver.disconnect();
      emblaApi.off("scroll", wake);
      emblaApi.off("resize", wake);
      emblaApi.off("reInit", wake);
      emblaApi.off("pointerDown", onPointerDown);
      emblaApi.off("pointerUp", onPointerUp);
      canvas.removeEventListener("webglcontextlost", teardown);
      for (const el of media) if (el) el.style.opacity = "";
    };
    canvas.addEventListener("webglcontextlost", teardown);

    return () => {
      teardown();
      renderer.dispose();
    };
  }, [emblaApi, rootRef, canvasRef, sources]);
}

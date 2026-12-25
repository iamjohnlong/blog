import type { EmblaCarouselType } from "embla-carousel";

/** Horizontal wheel distance (px) that advances one slide. */
const WHEEL_THRESHOLD = 30;
/** Quiet period (ms) that ends a gesture, including trackpad momentum. */
const GESTURE_END_MS = 200;

/**
 * Horizontal trackpad swipes (or shift + wheel) move one slide per gesture,
 * until the function it returns is called. Vertical wheel input is left to the
 * page.
 */
export function navigateByWheel(embla: EmblaCarouselType): () => void {
  const node = embla.rootNode();
  let accumulated = 0;
  let locked = false;
  let timer = 0;

  const onWheel = (event: WheelEvent) => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    // Also stops the browser's swipe-to-go-back gesture.
    event.preventDefault();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      accumulated = 0;
      locked = false;
    }, GESTURE_END_MS);
    if (locked) return;
    accumulated += event.deltaX;
    if (Math.abs(accumulated) < WHEEL_THRESHOLD) return;
    if (accumulated > 0) embla.scrollNext();
    else embla.scrollPrev();
    locked = true;
  };

  node.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    node.removeEventListener("wheel", onWheel);
    window.clearTimeout(timer);
  };
}

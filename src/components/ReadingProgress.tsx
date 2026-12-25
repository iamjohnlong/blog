import { onSettled } from "solid-js";

/** A thin bar under the header that fills as the page scrolls. */
export function ReadingProgress() {
  let bar!: HTMLDivElement;

  onSettled(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  });

  return (
    <div aria-hidden="true" class="fixed inset-x-0 top-14 z-[1001] h-px bg-border">
      <div
        ref={bar}
        class="h-full origin-left bg-primary/80"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

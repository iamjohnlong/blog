import { useRef, useEffect } from "react";
import { animate, stagger, createScope } from "animejs";

interface TextRevealProps {
  text: string;
  className?: string;
  /** Delay before animation starts (ms) */
  delay?: number;
  /** Element tag. Default "h1" */
  as?: "h1" | "h2" | "h3" | "p" | "span";
}

export function TextReveal({
  text,
  className = "",
  delay = 0,
  as: Tag = "h1",
}: TextRevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.opacity = "1";
      const words = el.querySelectorAll<HTMLElement>(".word");
      words.forEach((w) => {
        w.style.opacity = "1";
        w.style.transform = "none";
      });
      return;
    }

    const scope = createScope({ root: el }).add(() => {
      animate(".word", {
        opacity: [0, 1],
        translateY: ["0.5em", 0],
        delay: stagger(60, { start: delay + 100 }),
        duration: 600,
        ease: "out(3)",
      });
    });

    // Fade in the container
    animate(el, {
      opacity: [0, 1],
      delay,
      duration: 300,
      ease: "out(2)",
    });

    return () => { scope.revert(); };
  }, [text, delay]);

  const words = text.split(/\s+/);

  return (
    // @ts-expect-error -- Tag is a valid HTML element
    <Tag ref={ref} className={className} style={{ opacity: 0 }}>
      {words.map((word, i) => (
        <span
          key={i}
          className="word inline-block"
          style={{ opacity: 0 }}
        >
          {word}
          {i < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}

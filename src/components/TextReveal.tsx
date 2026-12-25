import { createEffect, For } from "solid-js";
import { dynamic } from "@solidjs/web";
import { animate, stagger, createScope } from "animejs";

interface TextRevealProps {
  text: string;
  class?: string;
  /** Delay before animation starts (ms) */
  delay?: number;
  /** Element tag. Default "h1" */
  as?: "h1" | "h2" | "h3" | "p" | "span";
}

export function TextReveal(props: TextRevealProps) {
  let el!: HTMLElement;
  const Tag = dynamic(() => props.as ?? "h1");
  const words = () => props.text.split(/\s+/);

  createEffect(
    () => ({ text: props.text, delay: props.delay ?? 0 }),
    ({ delay }) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.style.opacity = "1";
        for (const word of el.querySelectorAll<HTMLElement>(".word")) {
          word.style.opacity = "1";
          word.style.transform = "none";
        }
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

      return () => {
        scope.revert();
      };
    },
  );

  return (
    <Tag
      ref={(node: HTMLElement) => {
        el = node;
      }}
      class={props.class}
      style={{ opacity: 0 }}
    >
      <For each={words()}>
        {(word, i) => (
          <span class="word inline-block" style={{ opacity: 0 }}>
            {word}
            {i() < words().length - 1 ? "\u00A0" : ""}
          </span>
        )}
      </For>
    </Tag>
  );
}

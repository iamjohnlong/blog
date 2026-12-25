import { For } from 'solid-js'
import { createFileRoute, Link } from '@tanstack/solid-router'

export const Route = createFileRoute('/')({ component: Home })

const FACTS: Array<[string, string]> = [
  ['based in', 'felt, idaho'],
  ['writing about', 'code · notes · travel'],
  ['built with', 'tanstack start · solid 2'],
  ['cms', 'zelto'],
]

function Home() {
  return (
    <section class="flex min-h-[calc(100dvh-3.5rem-5rem)] items-center px-6 py-20 animate-in fade-in duration-700 ease-out motion-reduce:animate-none">
      <div class="mx-auto w-full max-w-3xl">
        <p class="mb-6 font-mono text-sm text-muted-foreground">
          <span class="text-primary">~</span> hello, world
        </p>
        <h1 class="text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl">
          Hi, I'm John.
        </h1>
        <p class="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground md:text-xl">
          Senior front-end engineer. This is where I keep stories, code &amp; far-off places.
        </p>

        <dl class="mt-12 grid max-w-md grid-cols-[8rem_1fr] gap-y-2 font-mono text-sm">
          <For each={FACTS}>
            {([key, value]) => (
              <div class="contents">
                <dt class="text-muted-foreground/70">{key}</dt>
                <dd class="text-foreground/85">{value}</dd>
              </div>
            )}
          </For>
        </dl>

        <div class="mt-12 flex flex-wrap items-center gap-3 text-sm">
          <Link
            to="/blog"
            class="group inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Read the blog
            <span class="transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
          <Link
            to="/resume"
            class="rounded-full border border-border px-5 py-2.5 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            Résumé
          </Link>
        </div>
      </div>
    </section>
  )
}

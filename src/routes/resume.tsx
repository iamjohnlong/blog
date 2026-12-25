import { For, Show, type ParentProps } from 'solid-js'
import { createFileRoute } from '@tanstack/solid-router'
import { createServerFn } from '@tanstack/solid-start'
import { shortCacheMiddleware } from '@/lib/zelto'
import { getResume, type Resume } from '@/lib/resume'

const fetchResume = createServerFn({ method: 'GET' })
  .middleware([shortCacheMiddleware])
  .handler(async (): Promise<Resume> => getResume())

export const Route = createFileRoute('/resume')({
  loader: () => fetchResume(),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.name} — Résumé` : 'Résumé' },
      {
        name: 'description',
        content: loaderData ? `${loaderData.name}, ${loaderData.headline}. ${loaderData.stack.join(', ')}.` : '',
      },
    ],
  }),
  component: ResumePage,
})

function ResumePage() {
  const resume = Route.useLoaderData()
  return (
    <div class="min-h-screen px-6 pb-24 pt-20 animate-in fade-in duration-700 ease-out motion-reduce:animate-none print:p-0">
      <article class="mx-auto max-w-3xl">
        <header class="mb-16">
          <div class="flex items-start justify-between gap-6">
            <h1 class="text-4xl font-semibold tracking-tight text-foreground md:text-5xl">{resume().name}</h1>
            <button
              type="button"
              onClick={() => window.print()}
              class="mt-2 shrink-0 rounded-full border border-border px-4 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground print:hidden"
            >
              print / pdf
            </button>
          </div>
          <p class="mt-4 text-lg text-muted-foreground md:text-xl">{resume().headline}</p>
          <Show when={resume().location || resume().email}>
            <p class="mt-4 flex flex-wrap gap-x-3 font-mono text-sm text-muted-foreground/80">
              <Show when={resume().location}>
                <span>{resume().location}</span>
              </Show>
              <Show when={resume().location && resume().email}>
                <span aria-hidden="true">·</span>
              </Show>
              <Show when={resume().email}>
                <a
                  href={`mailto:${resume().email}`}
                  class="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                >
                  {resume().email}
                </a>
              </Show>
            </p>
          </Show>
          <ul class="mt-6 flex flex-wrap gap-2">
            <For each={resume().stack}>
              {(tech) => <li class="rounded-full bg-muted px-3 py-1 font-mono text-xs text-foreground/80">{tech}</li>}
            </For>
          </ul>
        </header>

        <Show when={resume().summary}>
          <Section title="Summary">
            <p class="leading-8 text-foreground/80">{resume().summary}</p>
          </Section>
        </Show>

        <Section title="Skills">
          <dl class="space-y-4">
            <For each={resume().skills}>
              {(group) => (
                <div class="grid gap-2 sm:grid-cols-[10rem_1fr] sm:gap-4">
                  <dt class="text-sm text-muted-foreground sm:pt-1">{group.label}</dt>
                  <dd class="flex flex-wrap gap-1.5">
                    <For each={group.items}>
                      {(item) => <span class="rounded-md bg-muted px-2 py-0.5 text-sm text-foreground/80">{item}</span>}
                    </For>
                  </dd>
                </div>
              )}
            </For>
          </dl>
        </Section>

        <Section title="AI-assisted development">
          <Bullets items={resume().aiDevelopment} />
        </Section>

        <Section title="Experience">
          <ol>
            <For each={resume().experience}>
              {(role) => (
                <li class="group relative break-inside-avoid pb-10 pl-7 last:pb-0">
                  <span aria-hidden="true" class="absolute bottom-0 left-[4px] top-4 w-px bg-border group-last:hidden" />
                  <span
                    aria-hidden="true"
                    class={[
                      'absolute left-0 top-2 size-[9px] rounded-full border border-primary',
                      role.current ? 'bg-primary' : 'bg-background',
                    ]}
                  />
                  <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 class="text-lg font-semibold">
                      {role.company}
                      <span class="font-normal text-muted-foreground"> · {role.title}</span>
                      <Show when={role.current}>
                        <span class="ml-2 rounded-full bg-primary/15 px-2 py-0.5 align-middle font-mono text-[11px] font-normal text-primary">
                          now
                        </span>
                      </Show>
                    </h3>
                    <span class="font-mono text-xs text-muted-foreground">{role.period}</span>
                  </div>
                  <Show when={role.location}>
                    <p class="mt-0.5 text-sm text-muted-foreground/70">{role.location}</p>
                  </Show>
                  <Show when={role.summary}>
                    <p class="mt-3 text-foreground/80">{role.summary}</p>
                  </Show>
                  <Show when={role.highlights.length > 0}>
                    <div class="mt-3">
                      <Bullets items={role.highlights} />
                    </div>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </Section>

        <Section title="Earlier experience">
          <ul class="space-y-5">
            <For each={resume().earlierExperience}>
              {(role) => (
                <li>
                  <div class="flex flex-wrap items-baseline justify-between gap-x-4">
                    <h3 class="font-semibold">
                      {role.company}
                      <span class="font-normal text-muted-foreground"> · {role.title}</span>
                    </h3>
                    <span class="font-mono text-xs text-muted-foreground">{role.period}</span>
                  </div>
                  <Show when={role.summary}>
                    <p class="mt-1.5 text-foreground/80">{role.summary}</p>
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </Section>
      </article>
    </div>
  )
}

function Section(props: ParentProps<{ title: string }>) {
  return (
    <section class="mb-14">
      <h2 class="mb-6 border-b border-border pb-3 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
        {props.title}
      </h2>
      {props.children}
    </section>
  )
}

function Bullets(props: { items: string[] }) {
  return (
    <ul class="list-disc space-y-2 pl-5 text-foreground/80 marker:text-primary/70">
      <For each={props.items}>{(item) => <li>{item}</li>}</For>
    </ul>
  )
}

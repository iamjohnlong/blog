import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { shortCacheMiddleware } from '@/lib/tessera'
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
    <div className="min-h-screen px-6 pb-24 pt-20 animate-in fade-in duration-700 ease-out motion-reduce:animate-none print:p-0">
      <article className="mx-auto max-w-3xl">
        <header className="mb-16">
          <div className="flex items-start justify-between gap-6">
            <h1 className="text-4xl font-semibold tracking-tight text-foreground md:text-5xl">{resume.name}</h1>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-2 shrink-0 rounded-full border border-border px-4 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground print:hidden"
            >
              print / pdf
            </button>
          </div>
          <p className="mt-4 text-lg text-muted-foreground md:text-xl">{resume.headline}</p>
          {(resume.location || resume.email) && (
            <p className="mt-4 flex flex-wrap gap-x-3 font-mono text-sm text-muted-foreground/80">
              {resume.location && <span>{resume.location}</span>}
              {resume.location && resume.email && <span aria-hidden>·</span>}
              {resume.email && (
                <a
                  href={`mailto:${resume.email}`}
                  className="text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                >
                  {resume.email}
                </a>
              )}
            </p>
          )}
          <ul className="mt-6 flex flex-wrap gap-2">
            {resume.stack.map((tech) => (
              <li key={tech} className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-foreground/80">
                {tech}
              </li>
            ))}
          </ul>
        </header>

        {resume.summary && (
          <Section title="Summary">
            <p className="leading-8 text-foreground/80">{resume.summary}</p>
          </Section>
        )}

        <Section title="Skills">
          <dl className="space-y-4">
            {resume.skills.map((group) => (
              <div key={group.label} className="grid gap-2 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="text-sm text-muted-foreground sm:pt-1">{group.label}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span key={item} className="rounded-md bg-muted px-2 py-0.5 text-sm text-foreground/80">
                      {item}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="AI-assisted development">
          <Bullets items={resume.aiDevelopment} />
        </Section>

        <Section title="Experience">
          <ol>
            {resume.experience.map((role, i) => (
              <li key={i} className="group relative break-inside-avoid pb-10 pl-7 last:pb-0">
                <span aria-hidden className="absolute bottom-0 left-[4px] top-4 w-px bg-border group-last:hidden" />
                <span
                  aria-hidden
                  className={`absolute left-0 top-2 size-[9px] rounded-full border border-primary ${
                    role.current ? 'bg-primary' : 'bg-background'
                  }`}
                />
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="text-lg font-semibold">
                    {role.company}
                    <span className="font-normal text-muted-foreground"> · {role.title}</span>
                    {role.current && (
                      <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 align-middle font-mono text-[11px] font-normal text-primary">
                        now
                      </span>
                    )}
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">{role.period}</span>
                </div>
                {role.location && <p className="mt-0.5 text-sm text-muted-foreground/70">{role.location}</p>}
                {role.summary && <p className="mt-3 text-foreground/80">{role.summary}</p>}
                {role.highlights.length > 0 && (
                  <div className="mt-3">
                    <Bullets items={role.highlights} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Earlier experience">
          <ul className="space-y-5">
            {resume.earlierExperience.map((role, i) => (
              <li key={i}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3 className="font-semibold">
                    {role.company}
                    <span className="font-normal text-muted-foreground"> · {role.title}</span>
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">{role.period}</span>
                </div>
                {role.summary && <p className="mt-1.5 text-foreground/80">{role.summary}</p>}
              </li>
            ))}
          </ul>
        </Section>
      </article>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-14">
      <h2 className="mb-6 border-b border-border pb-3 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-foreground/80 marker:text-primary/70">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

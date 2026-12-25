import { createEffect, createMemo, createSignal, createUniqueId, For, onSettled, Show, untrack } from 'solid-js'
import { Drawer } from '@kobalte/core/drawer'
import { getRouteApi } from '@tanstack/solid-router'
import { PersonPanel } from '@/components/family-tree/PersonPanel'
import { TreeCanvas } from '@/components/family-tree/TreeCanvas'
import { evidenceLevels, evidenceText } from '@/lib/family-tree/evidence'
import { family, lifespan, people, stats, step } from '@/lib/family-tree/family'
import type { Arrow, Person } from '@/lib/family-tree/family'
import { era, timeRange } from '@/lib/family-tree/time'
import { createMediaQuery } from '@/lib/media-query'
import './family-tree.css'

const usedLevels = evidenceLevels.filter((level) => family.people.some((p) => p.evidence === level))
/** People with something to read, for "Surprise me". */
const storied = family.people.filter((p) => p.story.length > 0 || p.summary)
const TOUR_STEP_MS = 1600
const PLAY_MS_PER_YEAR = 55

const Route = getRouteApi('/family-tree')

export function FamilyTree() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const [query, setQuery] = createSignal('')
  const [active, setActive] = createSignal(0)
  const [tour, setTour] = createSignal<{ line: string[]; at: number }>()
  const [year, setYear] = createSignal<number>()
  const [playing, setPlaying] = createSignal(false)
  const [menuOpen, setMenuOpen] = createSignal(false)
  const isPhone = createMediaQuery('(max-width: 760px)')
  const titleId = createUniqueId()
  let root!: HTMLElement
  let searchBox!: HTMLInputElement

  const selected = createMemo(() => {
    const id = search().person
    return id ? people.get(id) : undefined
  })
  // On a phone the panel fills the screen, so it stays away while the tree is walking along a line.
  const panelOpen = createMemo(() => selected() !== undefined && !(isPhone() && tour()))
  // The panel keeps showing the last person while it slides away.
  const shown = createMemo<Person | undefined>((last) => selected() ?? last)

  const select = (id: string | undefined) => {
    setQuery('')
    setTour(undefined)
    void navigate({ search: (s) => ({ ...s, person: id }) })
  }
  const surprise = () => select(storied[Math.floor(Math.random() * storied.length)].id)

  const needle = createMemo(() => query().trim().toLowerCase())
  const matches = createMemo(() =>
    needle() ? family.people.filter((p) => p.name.toLowerCase().includes(needle())).slice(0, 8) : [],
  )

  onSettled(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('input, textarea'))) return
      if (e.key === '/') {
        e.preventDefault()
        searchBox.focus()
      } else if (e.key === 'Escape') {
        select(undefined)
      } else if (e.key === 'r') {
        surprise()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const person = selected()
        const next = person ? step(person.id, e.key as Arrow) : family.rootId
        if (next) select(next)
      }
    }
    // Captured, because the drawer stops arrow keys pressed inside it.
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  })

  createEffect(tour, (tour) => {
    if (!tour) return
    // Navigating reads the router's own state, which this must not follow.
    void untrack(() => navigate({ search: (s) => ({ ...s, person: tour.line[tour.at] }) }))
    const last = tour.at === tour.line.length - 1
    const timer = setTimeout(() => setTour(last ? undefined : { ...tour, at: tour.at + 1 }), TOUR_STEP_MS)
    return () => clearTimeout(timer)
  })

  // Advances by elapsed time, so a slow frame skips years instead of falling behind.
  createEffect(playing, (playing) => {
    if (!playing) return
    let last = performance.now()
    let carry = 0
    const advance = (now: number) => {
      carry += now - last
      last = now
      const years = Math.floor(carry / PLAY_MS_PER_YEAR)
      if (years > 0) {
        carry -= years * PLAY_MS_PER_YEAR
        const next = Math.min(timeRange.to, (year() ?? timeRange.from) + years)
        setYear(next)
        if (next === timeRange.to) {
          setPlaying(false)
          return
        }
      }
      frame = requestAnimationFrame(advance)
    }
    let frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  })

  const toggleTime = () => {
    const starting = year() === undefined
    setMenuOpen(false)
    setPlaying(starting)
    setYear(starting ? timeRange.from : undefined)
  }

  const Filters = () => (
    <div class="legend" role="group" aria-label="Highlight by evidence">
      <For each={usedLevels}>
        {(level) => (
          <button
            type="button"
            title={evidenceText[level].help}
            aria-pressed={search().evidence === level ? 'true' : 'false'}
            onClick={() => {
              setMenuOpen(false)
              void navigate({ search: (s) => ({ ...s, evidence: s.evidence === level ? undefined : level }) })
            }}
          >
            <span class="swatch" data-evidence={level} />
            {evidenceText[level].label}
          </button>
        )}
      </For>
    </div>
  )

  const TimeControls = (props: { year: number }) => {
    const count = createMemo(() => {
      const total = { alive: 0, maybe: 0, gone: 0 }
      for (const p of family.people) total[era(p, props.year)]++
      return total
    })
    return (
      <>
        <button
          type="button"
          class="play"
          aria-label={playing() ? 'Pause' : 'Play'}
          onClick={() => {
            if (!playing() && year() === timeRange.to) setYear(timeRange.from)
            setPlaying(!playing())
          }}
        >
          {playing() ? '❚❚' : '▶'}
        </button>
        <input
          type="range"
          aria-label="Year"
          min={timeRange.from}
          max={timeRange.to}
          value={props.year}
          style={{ '--progress': `${((props.year - timeRange.from) / (timeRange.to - timeRange.from)) * 100}%` }}
          onInput={(e) => {
            setPlaying(false)
            setYear(Number(e.currentTarget.value))
          }}
        />
        <output class="year">{props.year}</output>
        <span class="alive">
          <strong>{count().alive}</strong> alive
          <Show when={count().maybe > 0}>
            <span class="muted"> · {count().maybe} maybe</span>
          </Show>
        </span>
      </>
    )
  }

  return (
    <main ref={root} class="family-tree app" data-panel={panelOpen()}>
      <header>
        <h1>{family.title}</h1>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            const match = matches()[active()]
            if (match) select(match.id)
          }}
        >
          <input
            ref={searchBox}
            type="search"
            placeholder="Find a person"
            aria-label="Find a person"
            value={query()}
            onInput={(e) => {
              setQuery(e.currentTarget.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const by = e.key === 'ArrowDown' ? 1 : -1
                const count = matches().length
                setActive((i) => (count ? (i + by + count) % count : 0))
              } else if (e.key === 'Escape') {
                setQuery('')
                e.currentTarget.blur()
              }
            }}
          />
          <kbd class="search-key">/</kbd>
          <Show when={needle()}>
            <ul class="results">
              <For each={matches()} fallback={<li class="empty">No one by that name</li>}>
                {(p, i) => {
                  const at = () => p.name.toLowerCase().indexOf(needle())
                  return (
                    <li>
                      <button
                        type="button"
                        data-branch={p.branch}
                        data-active={i() === active()}
                        onMouseEnter={() => setActive(i())}
                        onClick={() => select(p.id)}
                      >
                        <span class="dot" />
                        <span>
                          {p.name.slice(0, at())}
                          <mark>{p.name.slice(at(), at() + needle().length)}</mark>
                          {p.name.slice(at() + needle().length)}
                        </span>
                        <span class="muted">{lifespan(p)}</span>
                      </button>
                    </li>
                  )
                }}
              </For>
            </ul>
          </Show>
        </form>
        <button
          type="button"
          class="menu-button"
          aria-label="Explore"
          data-active={search().evidence !== undefined}
          onClick={() => setMenuOpen(true)}
        >
          {/* Lucide's sliders-horizontal */}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3" />
          </svg>
        </button>
        <button type="button" class="surprise" title="Jump to a random ancestor (R)" onClick={surprise}>
          🎲 Surprise me
        </button>
        <dl class="stats">
          <div><dt>People</dt><dd>{stats.people}</dd></div>
          <div><dt>Generations</dt><dd>{stats.generations}</dd></div>
          <div><dt>Back to</dt><dd>{timeRange.from}s</dd></div>
          <div><dt>In records</dt><dd>{Math.round(stats.recordsShare * 100)}%</dd></div>
        </dl>
      </header>

      <TreeCanvas
        selectedId={selected()?.id}
        evidence={search().evidence}
        year={year()}
        covered={isPhone() && panelOpen()}
        overview={!isPhone()}
        onSelect={select}
      />

      <Show when={tour()}>
        {(tour) => (
          <div class="tour" role="status">
            <span class="tour-pulse" />
            Walking to {people.get(tour().line[tour().line.length - 1])?.name}
            <span class="muted">
              {tour().at + 1} / {tour().line.length}
            </span>
            <button type="button" onClick={() => setTour(undefined)}>Stop</button>
          </div>
        )}
      </Show>

      <Show
        when={isPhone()}
        fallback={
          <div class="dock">
            <Filters />
            <div class="time" role="group" aria-label="Time travel">
              <button
                type="button"
                class="time-toggle"
                aria-pressed={year() === undefined ? 'false' : 'true'}
                title="Show who was alive in a given year"
                onClick={toggleTime}
              >
                ⏳ Time travel
              </button>
              <Show when={year()}>{(year) => <TimeControls year={year()} />}</Show>
            </div>
            <p class="keys" aria-hidden="true">
              <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Esc</kbd> close · <kbd>R</kbd> surprise
            </p>
          </div>
        }
      >
        <Show when={year()}>
          {(year) => (
            <div class="dock">
              <div class="time" role="group" aria-label="Time travel">
                <TimeControls year={year()} />
                <button type="button" class="time-close" aria-label="Stop time travel" onClick={toggleTime}>×</button>
              </div>
            </div>
          )}
        </Show>
      </Show>

      <Drawer open={isPhone() && menuOpen()} onOpenChange={setMenuOpen}>
        <Drawer.Portal mount={root}>
          <Drawer.Overlay class="menu-overlay" />
          <Drawer.Content class="menu">
            <Drawer.Title>Explore</Drawer.Title>
            <button
              type="button"
              class="menu-row"
              onClick={() => {
                setMenuOpen(false)
                surprise()
              }}
            >
              <span aria-hidden="true">🎲</span> Surprise me
              <small>Meet a random ancestor</small>
            </button>
            <button type="button" class="menu-row" aria-pressed={year() === undefined ? 'false' : 'true'} onClick={toggleTime}>
              <span aria-hidden="true">⏳</span> {year() === undefined ? 'Time travel' : 'Stop time travel'}
              <small>See who was alive in any year</small>
            </button>
            <h3>Highlight by source</h3>
            <Filters />
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer>

      {/* Stays mounted so that it can slide away. Escape is handled above, where it leaves the search box alone. */}
      <div
        class="panel"
        role="dialog"
        aria-labelledby={titleId}
        data-open={panelOpen()}
        data-branch={shown()?.branch}
        inert={!panelOpen()}
      >
        <Show when={shown()} keyed>
          {(person) => (
            <PersonPanel
              person={person}
              titleId={titleId}
              onSelect={select}
              onWalk={(line) => setTour({ line, at: 0 })}
            />
          )}
        </Show>
      </div>
    </main>
  )
}

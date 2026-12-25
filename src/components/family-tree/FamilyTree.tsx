import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { SlidersHorizontal } from 'lucide-react'
import { PersonPanel } from '@/components/family-tree/PersonPanel'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { TreeCanvas } from '@/components/family-tree/TreeCanvas'
import { evidenceLevels, evidenceText } from '@/lib/family-tree/evidence'
import { family, lifespan, people, stats, step } from '@/lib/family-tree/family'
import type { Arrow } from '@/lib/family-tree/family'
import { era, timeRange } from '@/lib/family-tree/time'
import './family-tree.css'

const usedLevels = evidenceLevels.filter((level) => family.people.some((p) => p.evidence === level))
/** People with something to read, for "Surprise me". */
const storied = family.people.filter((p) => p.story.length > 0 || p.summary)
/** Heights the drawer rests at on a phone, as shares of the screen: just the name, half, and full. */
const PEEK = 0.3
const HALF = 0.55
const SNAP_POINTS = [PEEK, HALF, 1]
const TOUR_STEP_MS = 1600
const PLAY_MS_PER_YEAR = 55

const Route = getRouteApi('/family-tree')

export function FamilyTree() {
  const { person: personId, evidence } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [tour, setTour] = useState<{ line: string[]; at: number }>()
  const [year, setYear] = useState<number>()
  const [playing, setPlaying] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const selected = personId ? people.get(personId) : undefined
  const isPhone = useMediaQuery('(max-width: 760px)')
  const [menuOpen, setMenuOpen] = useState(false)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const [snap, setSnap] = useState<number | string | null>(HALF)
  // The drawer keeps showing the last person while it slides away, and opens half way each time.
  const [shown, setShown] = useState(selected)
  if (selected && selected !== shown) setShown(selected)
  if (!selected && snap !== HALF) setSnap(HALF)

  const select = useCallback(
    (id: string | undefined) => {
      setQuery('')
      setTour(undefined)
      void navigate({ search: (s) => ({ ...s, person: id }) })
    },
    [navigate],
  )
  const surprise = () => select(storied[Math.floor(Math.random() * storied.length)].id)

  const needle = query.trim().toLowerCase()
  const matches = needle ? family.people.filter((p) => p.name.toLowerCase().includes(needle)).slice(0, 8) : []

  // Read through a ref so the listener is added once but always sees the current selection.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest('input, textarea'))) return
    if (e.key === '/') {
      e.preventDefault()
      searchRef.current?.focus()
    } else if (e.key === 'Escape') {
      select(undefined)
    } else if (e.key === 'r') {
      surprise()
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      const next = selected ? step(selected.id, e.key as Arrow) : family.rootId
      if (next) select(next)
    }
  }
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keys.current(e)
    // Captured, because the drawer stops arrow keys pressed inside it.
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [])

  useEffect(() => {
    if (!tour) return
    void navigate({ search: (s) => ({ ...s, person: tour.line[tour.at] }) })
    const last = tour.at === tour.line.length - 1
    const timer = setTimeout(() => setTour(last ? undefined : { ...tour, at: tour.at + 1 }), TOUR_STEP_MS)
    return () => clearTimeout(timer)
  }, [tour, navigate])

  // Advances by elapsed time, so a slow frame skips years instead of falling behind.
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let carry = 0
    const advance = (now: number) => {
      carry += now - last
      last = now
      const years = Math.floor(carry / PLAY_MS_PER_YEAR)
      if (years > 0) {
        carry -= years * PLAY_MS_PER_YEAR
        setYear((y) => Math.min(timeRange.to, (y ?? timeRange.from) + years))
      }
      frame = requestAnimationFrame(advance)
    }
    let frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  if (playing && year === timeRange.to) setPlaying(false)

  const alive = year === undefined ? 0 : family.people.filter((p) => era(p, year) === 'alive').length
  const maybe = year === undefined ? 0 : family.people.filter((p) => era(p, year) === 'maybe').length

  const filters = (
    <div className="legend" role="group" aria-label="Highlight by evidence">
      {usedLevels.map((level) => (
        <button
          key={level}
          type="button"
          title={evidenceText[level].help}
          aria-pressed={evidence === level}
          onClick={() => {
            setMenuOpen(false)
            void navigate({ search: (s) => ({ ...s, evidence: evidence === level ? undefined : level }) })
          }}
        >
          <span className="swatch" data-evidence={level} />
          {evidenceText[level].label}
        </button>
      ))}
    </div>
  )
  const toggleTime = () => {
    setMenuOpen(false)
    setPlaying(year === undefined)
    setYear(year === undefined ? timeRange.from : undefined)
  }
  const timeControls = year !== undefined && (
    <>
      <button
        type="button"
        className="play"
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => {
          if (!playing && year === timeRange.to) setYear(timeRange.from)
          setPlaying(!playing)
        }}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <input
        type="range"
        aria-label="Year"
        min={timeRange.from}
        max={timeRange.to}
        value={year}
        style={{ '--progress': `${((year - timeRange.from) / (timeRange.to - timeRange.from)) * 100}%` } as CSSProperties}
        onChange={(e) => {
          setPlaying(false)
          setYear(Number(e.target.value))
        }}
      />
      <output className="year">{year}</output>
      <span className="alive">
        <strong>{alive}</strong> alive{maybe > 0 && <span className="muted"> · {maybe} maybe</span>}
      </span>
    </>
  )

  return (
    <main
      ref={setRoot}
      className="family-tree app"
      data-panel={selected ? '' : undefined}
      // At full height the drawer covers the tree, so the tree stays laid out for the half-way one.
      style={{ '--panel-share': snap === PEEK ? PEEK : HALF } as CSSProperties}
    >
      <header>
        <h1>{family.title}</h1>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            if (matches[active]) select(matches[active].id)
          }}
        >
          <input
            ref={searchRef}
            type="search"
            placeholder="Find a person"
            aria-label="Find a person"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const by = e.key === 'ArrowDown' ? 1 : -1
                setActive((i) => (matches.length ? (i + by + matches.length) % matches.length : 0))
              } else if (e.key === 'Escape') {
                setQuery('')
                e.currentTarget.blur()
              }
            }}
          />
          <kbd className="search-key">/</kbd>
          {needle && (
            <ul className="results">
              {matches.map((p, i) => {
                const at = p.name.toLowerCase().indexOf(needle)
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      data-branch={p.branch}
                      data-active={i === active || undefined}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => select(p.id)}
                    >
                      <span className="dot" />
                      <span>
                        {p.name.slice(0, at)}
                        <mark>{p.name.slice(at, at + needle.length)}</mark>
                        {p.name.slice(at + needle.length)}
                      </span>
                      <span className="muted">{lifespan(p)}</span>
                    </button>
                  </li>
                )
              })}
              {matches.length === 0 && <li className="empty">No one by that name</li>}
            </ul>
          )}
        </form>
        <button
          type="button"
          className="menu-button"
          aria-label="Explore"
          data-active={evidence !== undefined || undefined}
          onClick={() => setMenuOpen(true)}
        >
          <SlidersHorizontal size={18} aria-hidden />
        </button>
        <button type="button" className="surprise" title="Jump to a random ancestor (R)" onClick={surprise}>
          🎲 Surprise me
        </button>
        <dl className="stats">
          <div><dt>People</dt><dd>{stats.people}</dd></div>
          <div><dt>Generations</dt><dd>{stats.generations}</dd></div>
          <div><dt>Back to</dt><dd>{timeRange.from}s</dd></div>
          <div><dt>In records</dt><dd>{Math.round(stats.recordsShare * 100)}%</dd></div>
        </dl>
      </header>

      <TreeCanvas selectedId={selected?.id} evidence={evidence} year={year} onSelect={select} />

      {tour && (
        <div className="tour" role="status">
          <span className="tour-pulse" />
          Walking to {people.get(tour.line[tour.line.length - 1])?.name}
          <span className="muted">
            {tour.at + 1} / {tour.line.length}
          </span>
          <button type="button" onClick={() => setTour(undefined)}>Stop</button>
        </div>
      )}

      {isPhone ? (
        year !== undefined && (
          <div className="dock">
            <div className="time" role="group" aria-label="Time travel">
              {timeControls}
              <button type="button" className="time-close" aria-label="Stop time travel" onClick={toggleTime}>×</button>
            </div>
          </div>
        )
      ) : (
        <div className="dock">
          {filters}
          <div className="time" role="group" aria-label="Time travel">
            <button
              type="button"
              className="time-toggle"
              aria-pressed={year !== undefined}
              title="Show who was alive in a given year"
              onClick={toggleTime}
            >
              ⏳ Time travel
            </button>
            {timeControls}
          </div>
          <p className="keys" aria-hidden>
            <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> move · <kbd>Esc</kbd> close · <kbd>R</kbd> surprise
          </p>
        </div>
      )}

      <Drawer open={isPhone && menuOpen} onOpenChange={setMenuOpen} showSwipeHandle>
        <DrawerContent container={root} className="panel menu">
          <DrawerTitle>Explore</DrawerTitle>
          <button
            type="button"
            className="menu-row"
            onClick={() => {
              setMenuOpen(false)
              surprise()
            }}
          >
            <span aria-hidden>🎲</span> Surprise me
            <small>Meet a random ancestor</small>
          </button>
          <button type="button" className="menu-row" aria-pressed={year !== undefined} onClick={toggleTime}>
            <span aria-hidden>⏳</span> {year === undefined ? 'Time travel' : 'Stop time travel'}
            <small>See who was alive in any year</small>
          </button>
          <h3>Highlight by source</h3>
          {filters}
        </DrawerContent>
      </Drawer>

      <Drawer
        open={selected !== undefined}
        onOpenChange={(open, { reason }) => {
          // Escape is handled above with the other keys, where it leaves the search box alone.
          if (!open && reason !== 'escape-key') select(undefined)
        }}
        modal={false}
        disablePointerDismissal
        swipeDirection={isPhone ? 'down' : 'right'}
        showSwipeHandle={isPhone}
        snapPoints={isPhone ? SNAP_POINTS : undefined}
        snapPoint={isPhone ? snap : undefined}
        onSnapPointChange={setSnap}
      >
        <DrawerContent
          container={root}
          className="panel"
          data-branch={shown?.branch}
          initialFocus={false}
          finalFocus={false}
        >
          {shown && (
            <PersonPanel
              key={shown.id}
              person={shown}
              onSelect={select}
              onWalk={(line) => {
                setSnap(PEEK)
                setTour({ line, at: 0 })
              }}
            />
          )}
        </DrawerContent>
      </Drawer>
    </main>
  )
}

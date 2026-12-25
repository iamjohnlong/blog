import { family } from './family'
import type { Person } from './family'

export const thisYear = new Date().getFullYear()

/** How long someone with only a birth or only a death year might have lived. */
const SPAN = 90

/** Whether someone was alive in a year: for certain, possibly (only one end of their life is known), or not. */
export type Era = 'alive' | 'maybe' | 'gone'

const allYears = (date?: string) => date?.match(/\d{4}/g)?.map(Number)

/** First and last year a person is known to have been alive: birth to death, or to now for the living. */
const spans = new Map(
  family.people.map((p) => [p.id, { start: allYears(p.born)?.[0], end: p.living ? thisYear : allYears(p.died)?.at(-1) }]),
)

export function era(p: Person, year: number): Era {
  const { start, end } = spans.get(p.id)!
  if (start !== undefined && end !== undefined) return start <= year && year <= end ? 'alive' : 'gone'
  if (start !== undefined) return year >= start && year <= start + SPAN ? 'maybe' : 'gone'
  if (end !== undefined) return year <= end && year >= end - SPAN ? 'maybe' : 'gone'
  return 'gone'
}

/** Age in a year, when the birth year is known. */
export function ageIn(p: Person, year: number) {
  const { start } = spans.get(p.id)!
  return start === undefined ? undefined : year - start
}

/** Years lived, for the dead whose birth and death years are both known. */
export function yearsLived(p: Person) {
  const { start, end } = spans.get(p.id)!
  return p.living || start === undefined || end === undefined ? undefined : end - start
}

/** From the decade of the earliest known birth to now. */
export const timeRange = {
  from: Math.floor(Math.min(...[...spans.values()].flatMap((s) => (s.start === undefined ? [] : [s.start]))) / 10) * 10,
  to: thisYear,
}

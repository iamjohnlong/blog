import { z } from 'zod'
import raw from '../../../content/family.json'
import { evidenceLevels } from './evidence'

const branches = [
  'you',
  'children',
  'long-az',
  'brown',
  'kartchner',
  'ferguson',
  'long',
  'wheeler',
  'green',
  'debusk',
  'haley',
  'scott',
  'tapp',
  'hubbert',
  'dalton',
  'finch',
  'franklin',
] as const

const personSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  branch: z.enum(branches),
  evidence: z.enum(evidenceLevels),
  living: z.boolean().default(false),
  born: z.string().optional(),
  bornPlace: z.string().optional(),
  died: z.string().optional(),
  diedPlace: z.string().optional(),
  fsId: z.string().optional(),
  parents: z.array(z.string()).max(2),
  burial: z.string().optional(),
  occupation: z.string().optional(),
  summary: z.string().optional(),
  story: z.array(z.string()).default([]),
  events: z.array(z.strictObject({ date: z.string(), place: z.string().optional(), text: z.string() })).default([]),
  note: z.string().optional(),
  next: z.string().optional(),
  sources: z.array(z.strictObject({ title: z.string(), url: z.url().optional() })).default([]),
})

const familySchema = z.strictObject({
  title: z.string(),
  rootId: z.string(),
  spouseId: z.string(),
  people: z.array(personSchema),
  unions: z.array(
    z.strictObject({
      partners: z.tuple([z.string(), z.string()]),
      date: z.string().optional(),
      place: z.string().optional(),
      children: z.array(z.string()),
    }),
  ),
})

export type Person = z.infer<typeof personSchema>

export const family = familySchema.parse(raw)

export const people = new Map(family.people.map((p) => [p.id, p]))
if (people.size !== family.people.length) throw new Error('family.json has duplicate person ids')

export function person(id: string): Person {
  const found = people.get(id)
  if (!found) throw new Error(`family.json refers to unknown person "${id}"`)
  return found
}
for (const union of family.unions) union.partners.forEach(person)

export const NODE_W = 220
export const NODE_H = 72
export const COL = 290
const ROW = 90
const CHILD_COL = 244
/** Clear space between the parents' cards and the row of children. */
const CHILD_GAP = 56
/** Where a card sits between its parents: 0.5 is midway, 1 is level with the parent nearer the couple's row. */
const LEAN = 0.93

const spouseName = person(family.spouseId).name.split(' ')[0]

/** The two halves of the tree. Each grows from one of the couple, to the right (1) or the left (-1). */
export const sides = [
  { rootId: family.rootId, direction: 1, rootLabel: 'You', rootName: 'you', possessive: '' },
  { rootId: family.spouseId, direction: -1, rootLabel: 'Your wife', rootName: spouseName, possessive: `${spouseName}'s ` },
] as const

export type Side = (typeof sides)[number]
type Placed = {
  person: Person
  /** The couple's children belong to both sides, so they have none. */
  side?: Side
  /** How the person is related to "You". */
  label: string
  x: number
  y: number
  /** 0 for the couple, counting up through their ancestors; -1 for their children. */
  generation: number
  childId?: string
}

/** The couple's children, in the order family.json lists them. */
export const children = family.people.filter((p) => p.parents.includes(family.rootId))

/**
 * Two pedigrees back to back, with the point midway between the couple at 0, 0. Each side has one
 * column per generation and one row per person without parents. Everyone else sits between their
 * own parents, so cards never overlap, and leans towards the couple's row, so both sets of parents
 * end up close enough to show together at a readable zoom.
 *
 * The couple's children stand in a row centred under them, just below both sets of parents, where
 * the middle of the tree is empty.
 */
function layout() {
  const nodes = new Map<string, Placed>()
  for (const side of sides) {
    const placed: Placed[] = []
    let nextRow = 0
    const place = (id: string, generation: number, down: number, childId?: string): number => {
      if (nodes.has(id)) throw new Error(`"${id}" appears twice in the pedigree`)
      const x = side.direction * (generation + 0.5) * COL - NODE_W / 2
      const label = generationLabel(side, generation)
      const node: Placed = { person: person(id), side, label, x, y: 0, generation, childId }
      nodes.set(id, node)
      placed.push(node)
      const rows = node.person.parents.map((parent, i) => {
        // The father's ancestors are above the couple and lean down; the mother's are below and lean up.
        const parentDown = generation > 0 ? down : i === 0 ? LEAN : 1 - LEAN
        return place(parent, generation + 1, parentDown, id)
      })
      node.y = rows.length ? rows[0] + (rows[rows.length - 1] - rows[0]) * down : nextRow++ * ROW
      return node.y
    }
    const top = place(side.rootId, 0, 0.5) + NODE_H / 2
    for (const node of placed) node.y -= top
  }
  const near = [...nodes.values()].filter((node) => node.generation <= 1)
  const y = Math.max(...near.map((node) => node.y)) + NODE_H + CHILD_GAP
  children.forEach((child, i) => {
    const x = (i - (children.length - 1) / 2) * CHILD_COL - NODE_W / 2
    nodes.set(child.id, { person: child, label: 'Your children', x, y, generation: -1 })
  })
  return nodes
}

export const tree = layout()

/** Each side's generation columns, top to bottom. */
const columns = new Map<string, Placed[]>()
const columnKey = (node: Placed) => `${node.side?.rootId} ${node.generation}`
for (const node of tree.values()) {
  const column = columns.get(columnKey(node)) ?? []
  column.push(node)
  columns.set(columnKey(node), column)
}
for (const column of columns.values()) column.sort((a, b) => a.y - b.y)

export type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

/**
 * The card an arrow key moves to: the neighbour above or below in the same column, the parent most
 * nearly level when moving away from the couple, or the child when moving towards them. Down from the
 * couple are their children, who are side by side.
 */
export function step(id: string, arrow: Arrow): string | undefined {
  const node = tree.get(id)
  if (!node) return undefined
  if (!node.side) {
    if (arrow === 'ArrowUp') return family.rootId
    if (arrow === 'ArrowDown') return undefined
    return children[children.indexOf(node.person) + (arrow === 'ArrowRight' ? 1 : -1)]?.id
  }
  if (node.generation === 0 && arrow === 'ArrowDown') return children[children.length >> 1]?.id
  if (arrow === 'ArrowUp' || arrow === 'ArrowDown') {
    const column = columns.get(columnKey(node))!
    return column[column.indexOf(node) + (arrow === 'ArrowDown' ? 1 : -1)]?.person.id
  }
  if ((arrow === 'ArrowRight' ? 1 : -1) === node.side.direction) {
    let nearest: Placed | undefined
    for (const parentId of node.person.parents) {
      const parent = tree.get(parentId)!
      if (!nearest || Math.abs(parent.y - node.y) < Math.abs(nearest.y - node.y)) nearest = parent
    }
    return nearest?.person.id
  }
  return node.childId ?? sides.find((side) => side !== node.side)!.rootId
}

export const stats = {
  people: family.people.length,
  generations: new Set([...tree.values()].map((node) => node.generation)).size,
  recordsShare: family.people.filter((p) => p.evidence === 'records').length / family.people.length,
}

/** Ids from the person back to whichever of the couple they lead to, inclusive. */
export function lineTo(id: string): string[] {
  const line: string[] = []
  for (let at: string | undefined = id; at; at = tree.get(at)?.childId) line.push(at)
  return line
}

export function generationLabel(side: Side, generation: number) {
  if (generation === 0) return side.rootLabel
  const kin =
    generation < 4
      ? ['parents', 'grandparents', 'great-grandparents'][generation - 1]
      : `${generation - 2}× great-grandparents`
  const label = side.possessive + kin
  return label[0].toUpperCase() + label.slice(1)
}

const suffix = /^(jr|sr|i{1,3}|iv)\.?$/i

export function initials(name: string) {
  const words = name.split(/\s+/).filter((word) => !suffix.test(word))
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase()
}

const fullDate = (date?: string) =>
  date && /^\d{1,2} [A-Z][a-z]+ \d{4}$/.test(date) ? new Date(date) : undefined

/** Age on the day someone died, or today for the living, when the dates are known to the day. */
export function exactAge(p: Person) {
  const born = fullDate(p.born)
  const at = p.living ? new Date() : fullDate(p.died)
  if (!born || !at) return undefined
  const hadBirthday = at >= new Date(at.getFullYear(), born.getMonth(), born.getDate())
  return at.getFullYear() - born.getFullYear() - (hadBirthday ? 0 : 1)
}

/** Birth to death for the dead; for the living, their age today when their full birth date is known. */
export function lifespan(p: Person) {
  if (p.living) {
    const age = exactAge(p)
    return age === undefined ? '' : `Age ${age}`
  }
  const year = (date?: string) => date?.match(/\d{4}(–\d{4})?/)?.[0]
  const born = year(p.born)
  const died = year(p.died)
  if (born && died) return `${born}–${died}`
  if (born) return `${p.born?.startsWith('about') ? 'about ' : 'born '}${born}`
  return ''
}

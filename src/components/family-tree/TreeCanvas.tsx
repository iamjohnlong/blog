import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  NodeToolbar,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewportStore,
} from '@xyflow/react'
import type { Edge, Node, NodeProps, Viewport } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { COL, NODE_H, NODE_W, children, family, generationLabel, initials, lifespan, lineTo, sides, tree } from '@/lib/family-tree/family'
import type { Person } from '@/lib/family-tree/family'
import { evidenceText } from '@/lib/family-tree/evidence'
import type { Evidence } from '@/lib/family-tree/evidence'
import { ageIn, era } from '@/lib/family-tree/time'
import type { Era } from '@/lib/family-tree/time'

type CardHandle = { type: 'source' | 'target'; id?: string; position: Position }
type PersonData = {
  person: Person
  generation: number
  handles: CardHandle[]
  subtitle: string
  onLine: boolean
  dim: boolean
  selected: boolean
  era?: Era
}
type PersonNode = Node<PersonData, 'person'>
type GenerationNode = Node<{ label: string }, 'generation'>
type HeartNode = Node<Record<string, never>, 'heart'>
type AnyNode = PersonNode | GenerationNode | HeartNode

const HEADER = 56
const HEADING_H = 28
const EDGE = 24
const HEART = 30
const HANDLE = 6
/** Below this zoom names are too small to read, so cards are drawn as plain coloured blocks. */
const FAR_ZOOM = 0.35
/** Long enough that sweeping the mouse across the tree lights nothing up. */
const HOVER_MS = 110
/** When a full-screen panel has finished sliding over the tree; matches .panel in family-tree.css. */
const COVERED_MS = 320
/** The last generation's entrance delay plus the entrance itself. */
const ENTRANCE_MS = 1500
/** Room a popup needs above its card, and to either side of the card's middle. */
const PEEK_ROOM = { above: 190, beside: 145 }
const parentRows = [...tree.values()].filter((node) => node.generation === 1).map((node) => node.y + NODE_H / 2)
const parentReach = Math.max(0, ...parentRows.map(Math.abs)) + NODE_H / 2 + HEADER
const firstChild = children.length > 0 ? tree.get(children[0].id) : undefined
const childrenReach = firstChild ? firstChild.y + NODE_H + HEADER : 0

/**
 * Opens centred on the couple, zoomed out from 0.6 only as far as showing both sets of parents, the
 * children and their headings needs. Where that would be too small to read, it leaves out the
 * children, and then the parents too.
 */
function openingViewport(width: number, height: number): Viewport {
  const across = (generations: number) => (width / 2 - EDGE) / (generations * COL - (COL - NODE_W) / 2)
  const showing = (reach: number) => Math.min(0.6, across(2), (height / 2 - EDGE) / reach)
  const zoom =
    [showing(Math.max(parentReach, childrenReach)), showing(parentReach)].find((z) => z >= 0.45) ??
    Math.min(0.6, across(1))
  return { x: width / 2, y: height / 2, zoom }
}

const heading = (id: string, label: string, x: number, y: number): GenerationNode => ({
  id,
  type: 'generation',
  position: { x, y },
  width: NODE_W,
  height: HEADING_H,
  measured: { width: NODE_W, height: HEADING_H },
  handles: [],
  data: { label },
})

/** One heading per generation on each side, above the top card in its column. */
const generationNodes = sides.flatMap((side) => {
  const columns: { x: number; top: number }[] = []
  for (const { side: nodeSide, generation, x, y } of tree.values()) {
    if (nodeSide === side) columns[generation] = { x, top: Math.min(y, columns[generation]?.top ?? y) }
  }
  return columns.map(({ x, top }, generation) =>
    heading(`generation-${side.rootId}-${generation}`, generationLabel(side, generation), x, top - HEADER),
  )
})
// The children's heading is under their row, clear of the lines coming down to them.
if (firstChild) {
  generationNodes.push(heading('generation-children', firstChild.label, -NODE_W / 2, childrenReach - HEADING_H))
}

/** Where React Flow's stylesheet puts a handle: centred on the middle of one edge. */
const handleAt = (position: Position, width: number, height: number) => ({
  position,
  x: (position === Position.Left ? 0 : position === Position.Right ? width : width / 2) - HANDLE / 2,
  y: (position === Position.Top ? 0 : position === Position.Bottom ? height : height / 2) - HANDLE / 2,
  width: HANDLE,
  height: HANDLE,
})

/** A card's lines: in from its child and out to its parents, or for the couple's children, in from the heart. */
function cardHandles(id: string, direction?: 1 | -1): CardHandle[] {
  if (!direction) return [{ type: 'target', position: Position.Top }]
  const [inner, outer] = direction === 1 ? [Position.Left, Position.Right] : [Position.Right, Position.Left]
  const handles: CardHandle[] = [
    { type: 'target', position: inner },
    { type: 'source', id: 'parents', position: outer },
  ]
  if (id === family.spouseId) handles.push({ type: 'source', id: 'spouse', position: inner })
  return handles
}

/**
 * Sits on the marriage line, midway between the couple at 0, 0. It is kept above every card because
 * it never stops animating: the browser gives each card painted over it a layer of its own, which
 * halves the frame rate when they are all in view.
 */
const heartNode: HeartNode = {
  id: 'heart',
  type: 'heart',
  zIndex: 20,
  position: { x: -HEART / 2, y: -HEART / 2 },
  width: HEART,
  height: HEART,
  measured: { width: HEART, height: HEART },
  handles: [{ type: 'source', ...handleAt(Position.Bottom, HEART, HEART) }],
  data: {},
}

/**
 * Everything about a card that never changes. Stating its size and handles, which React Flow would
 * otherwise measure from the page, keeps its edges drawn when the card's data changes and lets
 * cards outside the view stay unmounted from the start.
 */
const cardFrames = [...tree.values()].map(({ person, side, generation, x, y }) => {
  const handles = cardHandles(person.id, side?.direction)
  return {
    person,
    generation,
    handles,
    node: {
      id: person.id,
      type: 'person' as const,
      position: { x, y },
      width: NODE_W,
      height: NODE_H,
      measured: { width: NODE_W, height: NODE_H },
      handles: handles.map((handle) => ({ ...handle, ...handleAt(handle.position, NODE_W, NODE_H) })),
    },
  }
})

const plainEdges: Edge[] = [
  {
    id: 'marriage',
    type: 'straight',
    source: family.spouseId,
    sourceHandle: 'spouse',
    target: family.rootId,
    className: 'edge marriage',
    interactionWidth: 16,
  },
]
for (const { person, side, childId } of tree.values()) {
  if (side && !childId) continue
  plainEdges.push({
    id: person.id,
    source: childId ?? heartNode.id,
    sourceHandle: childId && 'parents',
    target: person.id,
    className: `edge ${person.evidence}`,
    domAttributes: { 'data-branch': person.branch } as Edge['domAttributes'],
    interactionWidth: 0,
  })
}

const minimapColor = (node: AnyNode) =>
  node.type === 'person' ? `var(--c-${node.data.person.branch})` : 'transparent'

const PersonCard = memo(function PersonCard({ data }: NodeProps<PersonNode>) {
  const { person, generation, handles, subtitle, onLine, dim, selected, era } = data
  const evidence = evidenceText[person.evidence]
  return (
    <>
      {handles.map((handle) => (
        <Handle key={handle.position + handle.type} {...handle} isConnectable={false} />
      ))}
      <button
        type="button"
        className="node"
        style={{ '--gen': Math.abs(generation) } as CSSProperties}
        data-branch={person.branch}
        data-evidence={person.evidence}
        data-line={onLine || undefined}
        data-dim={dim || undefined}
        data-era={era}
        aria-pressed={selected}
      >
        <span className="node-avatar" aria-hidden>
          {initials(person.name)}
        </span>
        <span className="node-text">
          <span className="node-name">{person.name}</span>
          <span className="node-years">{subtitle}</span>
        </span>
        <span className="node-evidence" title={evidence.label}>
          {evidence.icon}
        </span>
      </button>
    </>
  )
})

/** The popup over a hovered card. It opens below the card, or to one side, where the view would cut it off. */
function Peek({ id }: { id: string }) {
  const { person, label, x, y } = tree.get(id)!
  const evidence = evidenceText[person.evidence]
  const width = useViewportStore((s) => s.width)
  // Read once: the popup closes as soon as the view moves.
  const view = useReactFlow().getViewport()
  const middle = (x + NODE_W / 2) * view.zoom + view.x
  const above = y * view.zoom + view.y
  return (
    <NodeToolbar
      nodeId={id}
      isVisible
      position={above < PEEK_ROOM.above ? Position.Bottom : Position.Top}
      align={middle < PEEK_ROOM.beside ? 'start' : middle > width - PEEK_ROOM.beside ? 'end' : 'center'}
      offset={12}
      className="peek"
      data-branch={person.branch}
    >
      <span className="peek-relation">{label}</span>
      {person.bornPlace && <span className="peek-place">Born in {person.bornPlace}</span>}
      {person.summary && <p>{person.summary}</p>}
      <span className="peek-hint">
        {evidence.icon} {evidence.label} · click to open
      </span>
    </NodeToolbar>
  )
}

function GenerationHeading({ data }: NodeProps<GenerationNode>) {
  return <div className="generation">{data.label}</div>
}

function Heart() {
  return (
    <>
      <button type="button" className="heart" title="Back to the couple" aria-label="Back to the couple">
        ♥
      </button>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </>
  )
}

const nodeTypes = { person: PersonCard, generation: GenerationHeading, heart: Heart }

type Props = {
  selectedId?: string
  evidence?: Evidence
  year?: number
  /** Whether the person's panel hides the tree, as it does on a phone. */
  covered: boolean
  onSelect: (id: string | undefined) => void
}

export const TreeCanvas = memo(function TreeCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  )
})

function Flow({ selectedId, evidence, year, covered, onSelect }: Props) {
  const { setCenter, setViewport, getViewport } = useReactFlow()
  const width = useViewportStore((s) => s.width)
  const height = useViewportStore((s) => s.height)
  const opening = useRef(getViewport())
  const far = useViewportStore((s) => s.transform[2] < FAR_ZOOM)
  const [hoverId, setHoverId] = useState<string>()
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const moving = useRef(false)
  const [entering, setEntering] = useState(true)

  // Only the first cards animate in; later ones mount as they scroll into view.
  useEffect(() => {
    const timer = setTimeout(() => setEntering(false), ENTRANCE_MS)
    return () => clearTimeout(timer)
  }, [])

  // These stay the same between renders: React Flow re-renders every card when a handler changes.
  const endHover = useCallback(() => {
    clearTimeout(hoverTimer.current)
    setHoverId(undefined)
  }, [])
  const startHover = useCallback((_: unknown, node: AnyNode) => {
    // Cards sliding under a still mouse are not being pointed at.
    if (node.type !== 'person' || moving.current) return
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setHoverId(node.id), HOVER_MS)
  }, [])
  // React Flow reports the end of every move but the start of only the user's own, so camera flights call this.
  const startMove = useCallback(() => {
    moving.current = true
    endHover()
  }, [endHover])
  const endMove = useCallback(() => {
    moving.current = false
  }, [])
  const clickNode = useCallback(
    (_: unknown, node: AnyNode) => {
      if (node.type === 'person') onSelect(node.id)
      if (node.type === 'heart') {
        onSelect(undefined)
        startMove()
        opening.current = openingViewport(width, height)
        void setViewport(opening.current, { duration: 800 })
      }
    },
    [onSelect, startMove, setViewport, width, height],
  )
  const clickPane = useCallback(() => onSelect(undefined), [onSelect])

  // Depends on the canvas size so the camera re-centres when the detail panel resizes it.
  // With nobody selected, only an untouched opening view follows the size, so closing the panel moves nothing.
  useEffect(() => {
    if (!width || !height) return
    const target = selectedId ? tree.get(selectedId) : undefined
    const at = getViewport()
    if (target) {
      const centre = (duration: number) => {
        startMove()
        void setCenter(target.x + NODE_W / 2, target.y + NODE_H / 2, { zoom: Math.max(at.zoom, 0.85), duration })
      }
      if (!covered) return void centre(700)
      // Moving the tree is the slow part, so it waits until the panel hides it and nothing is animating.
      const timer = setTimeout(centre, COVERED_MS, 0)
      return () => clearTimeout(timer)
    }
    if (at.x === opening.current.x && at.y === opening.current.y && at.zoom === opening.current.zoom) {
      opening.current = openingViewport(width, height)
      void setViewport(opening.current)
    }
  }, [selectedId, covered, width, height, startMove, setCenter, setViewport, getViewport])

  // Hovering previews another line back to the couple without losing the selected one.
  const { line, preview } = useMemo(
    () => ({
      line: new Set(selectedId ? lineTo(selectedId) : []),
      preview: new Set(hoverId && hoverId !== selectedId ? lineTo(hoverId) : []),
    }),
    [selectedId, hoverId],
  )

  const edges = useMemo(
    () =>
      plainEdges.map((edge) => {
        const state = line.has(edge.id) ? 'on-line' : preview.has(edge.id) ? 'preview' : undefined
        return state ? { ...edge, className: `${edge.className} ${state}`, interactionWidth: 16 } : edge
      }),
    [line, preview],
  )

  // Unchanged cards keep their node object, so React Flow re-renders only the cards that changed.
  const built = useRef(new Map<string, PersonNode>())
  const nodes = useMemo(() => {
    const people: PersonNode[] = []
    for (const { person, generation, handles, node: frame } of cardFrames) {
      const onLine = line.has(person.id) || preview.has(person.id)
      const personEra = year === undefined ? undefined : era(person, year)
      // Far out the age is not shown, so a new year only changes the cards of those born or dying.
      const age = year === undefined || far ? undefined : ageIn(person, year)
      let subtitle = lifespan(person) || (person.living ? 'Private' : 'Dates unknown')
      if (age !== undefined && personEra === 'alive') subtitle = `Age ${age} in ${year}`
      if (age !== undefined && personEra === 'maybe') subtitle = `Maybe alive, ${age} in ${year}`
      const dim = (evidence !== undefined && person.evidence !== evidence) || personEra === 'gone'
      const selected = person.id === selectedId
      const previous = built.current.get(person.id)
      const old = previous?.data
      if (
        old?.subtitle === subtitle &&
        old.onLine === onLine &&
        old.dim === dim &&
        old.selected === selected &&
        old.era === personEra
      ) {
        people.push(previous!)
        continue
      }
      const node: PersonNode = {
        ...frame,
        data: { person, generation, handles, subtitle, onLine, dim, selected, era: personEra },
      }
      built.current.set(person.id, node)
      people.push(node)
    }
    return [...generationNodes, heartNode, ...people]
  }, [line, preview, selectedId, evidence, year, far])

  return (
    <div
      className="canvas"
      data-far={far || undefined}
      data-lit={line.size > 0 || preview.size > 0 || undefined}
      data-entering={entering || undefined}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        forceColorMode="dark"
        minZoom={0.02}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        onlyRenderVisibleElements
        onNodeClick={clickNode}
        onNodeMouseEnter={startHover}
        onNodeMouseLeave={endHover}
        onMoveStart={startMove}
        onMoveEnd={endMove}
        onPaneClick={clickPane}
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1.6} color="#34504f" />
        <Controls showInteractive={false} />
        {hoverId && hoverId !== selectedId && <Peek key={hoverId} id={hoverId} />}
        <MiniMap<AnyNode>
          pannable
          zoomable
          nodeColor={minimapColor}
          nodeStrokeWidth={0}
          nodeBorderRadius={20}
          maskColor="rgb(8 14 15 / 0.7)"
        />
      </ReactFlow>
    </div>
  )
}

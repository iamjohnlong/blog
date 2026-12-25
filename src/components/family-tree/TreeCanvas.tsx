import { createContext, createEffect, createMemo, createProjection, createSignal, For, onSettled, Show, untrack, useContext } from 'solid-js'
import type { Accessor } from 'solid-js'
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  NodeToolbar,
  SolidFlow,
  SolidFlowProvider,
  useSolidFlow,
} from '@dschz/solid-flow'
import type { Edge, Node, NodeProps, NodeTypes, Position, Viewport } from '@dschz/solid-flow'
import '@dschz/solid-flow/style.css'
import { COL, NODE_H, NODE_W, children, family, generationLabel, initials, lifespan, lineTo, sides, tree } from '@/lib/family-tree/family'
import type { Person } from '@/lib/family-tree/family'
import { evidenceText } from '@/lib/family-tree/evidence'
import type { Evidence } from '@/lib/family-tree/evidence'
import { ageIn, era } from '@/lib/family-tree/time'

type NodeHandle = NonNullable<Node['handles']>[number]
type CardHandle = { type: 'source' | 'target'; id?: string; position: Position }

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

/** Where the camera is until the canvas has been measured. */
const UNPLACED: Viewport = { x: 0, y: 0, zoom: 1 }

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

const heading = (id: string, label: string, x: number, y: number): Node => ({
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

/** Where Solid Flow's stylesheet puts a handle: centred on the middle of one edge. */
const handleAt = (position: Position, width: number, height: number) => ({
  position: position as NodeHandle['position'],
  x: (position === 'left' ? 0 : position === 'right' ? width : width / 2) - HANDLE / 2,
  y: (position === 'top' ? 0 : position === 'bottom' ? height : height / 2) - HANDLE / 2,
  width: HANDLE,
  height: HANDLE,
})

/** A card's lines: in from its child and out to its parents, or for the couple's children, in from the heart. */
function cardHandles(id: string, direction?: 1 | -1): CardHandle[] {
  if (!direction) return [{ type: 'target', position: 'top' }]
  const [inner, outer]: Position[] = direction === 1 ? ['left', 'right'] : ['right', 'left']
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
const heartNode: Node = {
  id: 'heart',
  type: 'heart',
  zIndex: 20,
  position: { x: -HEART / 2, y: -HEART / 2 },
  width: HEART,
  height: HEART,
  measured: { width: HEART, height: HEART },
  handles: [{ type: 'source', ...handleAt('bottom', HEART, HEART) }],
  data: {},
}

/** What a card shows that never changes, by person id. */
const cards = new Map(
  [...tree.values()].map(({ person, side, generation }) => [
    person.id,
    { person, generation, handles: cardHandles(person.id, side?.direction) },
  ]),
)

/**
 * The flow's nodes never change: cards read what does from ViewContext. Stating their size and
 * handles, which Solid Flow would otherwise measure from the page, lets cards outside the view stay
 * unmounted from the start.
 */
const nodes: Node[] = [
  ...generationNodes,
  heartNode,
  ...[...tree.values()].map(({ person, x, y }) => ({
    id: person.id,
    type: 'person',
    position: { x, y },
    width: NODE_W,
    height: NODE_H,
    measured: { width: NODE_W, height: NODE_H },
    handles: cards.get(person.id)!.handles.map((handle) => ({ ...handle, ...handleAt(handle.position, NODE_W, NODE_H) })),
    data: {},
  })),
]

const plainEdges: Edge[] = [
  {
    id: 'marriage',
    type: 'straight',
    source: family.spouseId,
    sourceHandle: 'spouse',
    target: family.rootId,
    class: 'edge marriage',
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
    class: `edge ${person.evidence}`,
    domAttributes: { 'data-branch': person.branch } as Edge['domAttributes'],
    interactionWidth: 0,
  })
}

const minimapColor = (node: Node) => {
  const card = cards.get(node.id)
  return card ? `var(--c-${card.person.branch})` : 'transparent'
}

/** What decides how the cards look, read by each card for itself so that only those affected change. */
type View = {
  selectedId: Accessor<string | undefined>
  evidence: Accessor<Evidence | undefined>
  year: Accessor<number | undefined>
  /** Whether the cards are drawn as plain blocks. */
  far: Accessor<boolean>
  /** The people from the selected person back to the couple. */
  line: Accessor<ReadonlySet<string>>
  /** The same for the person under the mouse. */
  preview: Accessor<ReadonlySet<string>>
}
const ViewContext = createContext<View>()

const NOBODY: ReadonlySet<string> = new Set()

const undated = (person: Person) => lifespan(person) || (person.living ? 'Private' : 'Dates unknown')

function PersonCard(props: NodeProps) {
  const view = useContext(ViewContext)
  // A mounted card is always the same person.
  const { person, generation, handles } = cards.get(untrack(() => props.id))!
  const evidence = evidenceText[person.evidence]
  const personEra = createMemo(() => {
    const year = view.year()
    return year === undefined ? undefined : era(person, year)
  })
  const subtitle = createMemo(() => {
    const year = view.year()
    // Far out the age is not shown, so a new year only changes the cards of those born or dying.
    const age = year === undefined || view.far() ? undefined : ageIn(person, year)
    if (age !== undefined && personEra() === 'alive') return `Age ${age} in ${year}`
    if (age !== undefined && personEra() === 'maybe') return `Maybe alive, ${age} in ${year}`
    return undated(person)
  })
  return (
    <>
      <For each={handles}>
        {(handle) => <Handle type={handle.type} id={handle.id} position={handle.position} isConnectable={false} />}
      </For>
      <button
        type="button"
        class="node"
        style={{ '--gen': Math.abs(generation) }}
        data-branch={person.branch}
        data-evidence={person.evidence}
        data-line={view.line().has(person.id) || view.preview().has(person.id)}
        data-dim={(view.evidence() !== undefined && person.evidence !== view.evidence()) || personEra() === 'gone'}
        data-era={personEra()}
        aria-pressed={view.selectedId() === person.id ? 'true' : 'false'}
      >
        <span class="node-avatar" aria-hidden="true">
          {initials(person.name)}
        </span>
        <span class="node-text">
          <span class="node-name">{person.name}</span>
          <span class="node-years">{subtitle()}</span>
        </span>
        <span class="node-evidence" title={evidence.label}>
          {evidence.icon}
        </span>
      </button>
    </>
  )
}

/** The popup over a hovered card. It opens below the card, or to one side, where the view would cut it off. */
function Peek(props: { id: string }) {
  const { flow } = useSolidFlow()
  // Read once: each card gets its own popup, which closes as soon as the view moves.
  const { id, zoom, left, top, width } = untrack(() => ({
    id: props.id,
    zoom: flow.viewport.zoom,
    left: flow.viewport.x,
    top: flow.viewport.y,
    width: flow.width,
  }))
  const { person, label, x, y } = tree.get(id)!
  const evidence = evidenceText[person.evidence]
  const middle = (x + NODE_W / 2) * zoom + left
  const above = y * zoom + top
  return (
    <NodeToolbar
      nodeId={id}
      isVisible
      position={above < PEEK_ROOM.above ? 'bottom' : 'top'}
      align={middle < PEEK_ROOM.beside ? 'start' : middle > width - PEEK_ROOM.beside ? 'end' : 'center'}
      offset={12}
      class="peek"
      data-branch={person.branch}
    >
      <span class="peek-relation">{label}</span>
      {person.bornPlace && <span class="peek-place">Born in {person.bornPlace}</span>}
      {person.summary && <p>{person.summary}</p>}
      <span class="peek-hint">
        {evidence.icon} {evidence.label} · click to open
      </span>
    </NodeToolbar>
  )
}

function GenerationHeading(props: NodeProps<{ label: string }>) {
  return <div class="generation">{props.data.label}</div>
}

function Heart() {
  return (
    <>
      <button type="button" class="heart" title="Back to the couple" aria-label="Back to the couple">
        ♥
      </button>
      <Handle type="source" position="bottom" isConnectable={false} />
    </>
  )
}

const nodeTypes = { person: PersonCard, generation: GenerationHeading, heart: Heart } as NodeTypes

type Props = {
  selectedId?: string
  evidence?: Evidence
  year?: number
  /** Whether the person's panel hides the tree, as it does on a phone. */
  covered: boolean
  /** Whether there is room for the overview. It draws everyone, which phones would pay for while loading. */
  overview: boolean
  onSelect: (id: string | undefined) => void
}

export function TreeCanvas(props: Props) {
  return (
    <SolidFlowProvider>
      <Flow {...props} />
    </SolidFlowProvider>
  )
}

function Flow(props: Props) {
  const { flow, commands } = useSolidFlow()
  const far = createMemo(() => flow.viewport.zoom < FAR_ZOOM)
  const [hoverId, setHoverId] = createSignal<string>()
  const [entering, setEntering] = createSignal(true)
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  let moving = false
  let opening = UNPLACED

  // Only the first cards animate in; later ones mount as they scroll into view.
  onSettled(() => {
    const timer = setTimeout(() => setEntering(false), ENTRANCE_MS)
    return () => {
      clearTimeout(timer)
      clearTimeout(hoverTimer)
    }
  })

  const endHover = () => {
    clearTimeout(hoverTimer)
    setHoverId(undefined)
  }
  const startHover = ({ node, event }: { node: Node; event: PointerEvent }) => {
    // Touches do not hover, and cards sliding under a still mouse are not being pointed at.
    if (node.type !== 'person' || event.pointerType === 'touch' || moving) return
    clearTimeout(hoverTimer)
    hoverTimer = setTimeout(() => setHoverId(node.id), HOVER_MS)
  }
  // Solid Flow reports the end of every move but the start of only the user's own, so camera flights call this.
  const startMove = () => {
    moving = true
    endHover()
  }
  const endMove = () => {
    moving = false
  }
  const clickNode = ({ node }: { node: Node }) => {
    if (node.type === 'person') props.onSelect(node.id)
    if (node.type === 'heart') {
      props.onSelect(undefined)
      startMove()
      opening = openingViewport(flow.width, flow.height)
      void commands.setViewport(opening, { duration: 800 })
    }
  }

  // Depends on the canvas size so the camera re-centres when the detail panel resizes it.
  // With nobody selected, only an untouched opening view follows the size, so closing the panel moves nothing.
  // A child of the flow, because effects run in the order they are created: from here it would move
  // the camera before the flow listens for that, and the flow would never show it.
  const Camera = () => {
    createEffect(
      () => ({
        target: props.selectedId ? tree.get(props.selectedId) : undefined,
        covered: props.covered,
        ready: flow.viewportInitialized,
        width: flow.width,
        height: flow.height,
      }),
      ({ target, covered, ready, width, height }) => {
        if (!ready || !width || !height) return
        const at = untrack(() => ({ ...flow.viewport }))
        if (target) {
          const centre = (duration: number) => {
            startMove()
            const zoom = Math.max(at.zoom, 0.85)
            void untrack(() => commands.setCenter(target.x + NODE_W / 2, target.y + NODE_H / 2, { zoom, duration }))
          }
          if (!covered) {
            centre(700)
            return
          }
          // Moving the tree is the slow part, so it waits until the panel hides it and nothing is animating.
          const timer = setTimeout(centre, COVERED_MS, 0)
          return () => clearTimeout(timer)
        }
        if (at.x === opening.x && at.y === opening.y && at.zoom === opening.zoom) {
          opening = openingViewport(width, height)
          void untrack(() => commands.setViewport(opening))
        }
      },
    )
    return null
  }

  // Hovering previews another line back to the couple without losing the selected one.
  const hovered = createMemo(() => (hoverId() === props.selectedId ? undefined : hoverId()))
  const line = createMemo(() => (props.selectedId ? new Set(lineTo(props.selectedId)) : NOBODY))
  const preview = createMemo(() => {
    const id = hovered()
    return id ? new Set(lineTo(id)) : NOBODY
  })

  const edges = createProjection<Edge[]>(
    (draft) => {
      plainEdges.forEach((plain, i) => {
        const state = line().has(plain.id) ? 'on-line' : preview().has(plain.id) ? 'preview' : undefined
        draft[i].class = state ? `${plain.class} ${state}` : plain.class
        draft[i].interactionWidth = state ? 16 : plain.interactionWidth
      })
    },
    plainEdges.map((edge) => ({ ...edge })),
  )

  const view: View = {
    selectedId: () => props.selectedId,
    evidence: () => props.evidence,
    year: () => props.year,
    far,
    line,
    preview,
  }

  return (
    <ViewContext value={view}>
      <div
        class="canvas"
        data-far={far()}
        data-lit={line().size > 0 || preview().size > 0}
        data-entering={entering()}
      >
        <SolidFlow
          defaultNodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          initialViewport={UNPLACED}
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
          onNodePointerEnter={startHover}
          onNodePointerLeave={endHover}
          onMoveStart={startMove}
          onMoveEnd={endMove}
          onPaneClick={() => props.onSelect(undefined)}
        >
          <Camera />
          <Background variant="dots" gap={26} size={1.6} patternColor="#34504f" />
          <Controls showLock={false} />
          <Show when={hovered()} keyed>
            {(id) => <Peek id={id} />}
          </Show>
          <Show when={props.overview}>
            <MiniMap
              pannable
              zoomable
              nodeColor={minimapColor}
              nodeStrokeWidth={0}
              nodeBorderRadius={20}
              maskColor="rgb(8 14 15 / 0.7)"
            />
          </Show>
        </SolidFlow>
      </div>
    </ViewContext>
  )
}

import { createSignal, For, onSettled, Show, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { useTuning, FIELD_META, DEFAULTS } from '@/lib/parallax-tuning'

const scrollFields = FIELD_META.filter((f) => f.group === 'scroll')
const carouselFields = FIELD_META.filter((f) => f.group === 'carousel')

export function DevTuner() {
	const { values, set, reset } = useTuning()
	const [collapsed, setCollapsed] = createSignal(false)
	const [pos, setPos] = createSignal({ x: 16, y: 16 })
	let dragOffset: { x: number; y: number } | undefined

	const onMouseDown = (e: MouseEvent) => {
		dragOffset = { x: e.clientX - pos().x, y: e.clientY - pos().y }
		e.preventDefault()
	}

	onSettled(() => {
		const onMouseMove = (e: MouseEvent) => {
			if (!dragOffset) return
			setPos({ x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y })
		}
		const onMouseUp = () => {
			dragOffset = undefined
		}
		window.addEventListener('mousemove', onMouseMove)
		window.addEventListener('mouseup', onMouseUp)
		return () => {
			window.removeEventListener('mousemove', onMouseMove)
			window.removeEventListener('mouseup', onMouseUp)
		}
	})

	const copyToClipboard = () => {
		const lines = FIELD_META.map((f) => {
			const v = values[f.key]
			const def = DEFAULTS[f.key]
			const changed = v !== def ? ' // ← changed' : ''
			if (f.type === 'number') {
				return `const ${toConstName(f.key)} = ${v};${changed}`
			}
			return `const ${toConstName(f.key)} = "${v}";${changed}`
		})
		navigator.clipboard.writeText(lines.join('\n'))
	}

	const fields = (metas: typeof FIELD_META) => (
		<For each={metas}>
			{(f) => <Field meta={f} value={values[f.key]} onChange={(v) => set(f.key, v as never)} />}
		</For>
	)

	return (
		<div
			style={{
				position: 'fixed',
				left: `${pos().x}px`,
				top: `${pos().y}px`,
				'z-index': 99999,
				width: collapsed() ? 'auto' : '320px',
				'font-family': 'ui-monospace, monospace',
				'font-size': '11px',
			}}
		>
			<div
				onMouseDown={onMouseDown}
				style={{
					background: '#0f172a',
					color: '#e2e8f0',
					padding: '6px 10px',
					cursor: 'grab',
					'border-radius': collapsed() ? '6px' : '6px 6px 0 0',
					border: '1px solid #334155',
					'border-bottom': collapsed() ? '1px solid #334155' : 'none',
					display: 'flex',
					'justify-content': 'space-between',
					'align-items': 'center',
					'user-select': 'none',
				}}
			>
				<span style={{ 'font-weight': 600, 'letter-spacing': '0.05em' }}>⚙ Parallax Tuner</span>
				<span style={{ display: 'flex', gap: '6px' }}>
					<button type="button" onClick={copyToClipboard} style={btnStyle} title="Copy current values as consts">
						📋
					</button>
					<button type="button" onClick={reset} style={btnStyle} title="Reset to defaults">
						↺
					</button>
					<button type="button" onClick={() => setCollapsed(!collapsed())} style={btnStyle}>
						{collapsed() ? '▼' : '▲'}
					</button>
				</span>
			</div>

			<Show when={!collapsed()}>
				<div
					style={{
						background: '#1e293b',
						border: '1px solid #334155',
						'border-top': 'none',
						'border-radius': '0 0 6px 6px',
						padding: '8px 10px',
						'max-height': '80vh',
						'overflow-y': 'auto',
					}}
				>
					<Group label="Scroll / Parallax">{fields(scrollFields)}</Group>
					<Group label="Carousel Sizing">{fields(carouselFields)}</Group>
				</div>
			</Show>
		</div>
	)
}

function Group(props: ParentProps<{ label: string }>) {
	return (
		<div style={{ 'margin-bottom': '8px' }}>
			<div
				style={{
					color: '#67e8f9',
					'font-size': '10px',
					'font-weight': 700,
					'text-transform': 'uppercase',
					'letter-spacing': '0.1em',
					'margin-bottom': '4px',
					'padding-bottom': '2px',
					'border-bottom': '1px solid #334155',
				}}
			>
				{props.label}
			</div>
			{props.children}
		</div>
	)
}

function Field(props: {
	meta: (typeof FIELD_META)[number]
	value: string | number
	onChange: (v: string | number) => void
}) {
	const isDefault = () => props.value === DEFAULTS[props.meta.key]

	return (
		<div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'margin-bottom': '3px' }}>
			<label style={{ flex: '0 0 140px', color: isDefault() ? '#94a3b8' : '#fbbf24', 'font-size': '10px' }}>
				{props.meta.label}
			</label>
			<Show
				when={props.meta.type === 'number'}
				fallback={
					// String fields (aspect ratios, widths)
					<input
						type="text"
						value={props.value}
						onInput={(e) => props.onChange(e.currentTarget.value)}
						style={{
							flex: 1,
							background: '#0f172a',
							color: isDefault() ? '#e2e8f0' : '#fbbf24',
							border: '1px solid #475569',
							'border-radius': '3px',
							padding: '2px 6px',
							'font-size': '11px',
							'font-family': 'inherit',
						}}
					/>
				}
			>
				<input
					type="range"
					min={props.meta.min}
					max={props.meta.max}
					step={props.meta.step}
					value={props.value}
					onInput={(e) => props.onChange(parseFloat(e.currentTarget.value))}
					style={{ flex: 1, 'accent-color': '#22d3ee', height: '14px' }}
				/>
				<input
					type="number"
					value={props.value}
					min={props.meta.min}
					max={props.meta.max}
					step={props.meta.step}
					onInput={(e) => props.onChange(parseFloat(e.currentTarget.value) || 0)}
					style={{
						width: '52px',
						background: '#0f172a',
						color: isDefault() ? '#e2e8f0' : '#fbbf24',
						border: '1px solid #475569',
						'border-radius': '3px',
						padding: '1px 4px',
						'font-size': '11px',
						'text-align': 'right',
						'font-family': 'inherit',
					}}
				/>
			</Show>
		</div>
	)
}

const btnStyle: JSX.CSSProperties = {
	background: 'none',
	border: 'none',
	color: '#94a3b8',
	cursor: 'pointer',
	'font-size': '13px',
	padding: '0 2px',
	'line-height': 1,
}

function toConstName(key: string): string {
	return key.replace(/([A-Z])/g, '_$1').toUpperCase()
}

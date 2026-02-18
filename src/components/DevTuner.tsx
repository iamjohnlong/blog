import { useState, useRef, useCallback, useEffect } from 'react'
import { useTuning, FIELD_META, DEFAULTS } from '@/lib/parallax-tuning'

export function DevTuner() {
	const { values, set, reset } = useTuning()
	const [collapsed, setCollapsed] = useState(false)
	const [pos, setPos] = useState({ x: 16, y: 16 })
	const dragging = useRef(false)
	const dragOffset = useRef({ x: 0, y: 0 })

	const onMouseDown = useCallback((e: React.MouseEvent) => {
		dragging.current = true
		dragOffset.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }
		e.preventDefault()
	}, [pos])

	useEffect(() => {
		const onMouseMove = (e: MouseEvent) => {
			if (!dragging.current) return
			setPos({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y })
		}
		const onMouseUp = () => {
			dragging.current = false
		}
		window.addEventListener('mousemove', onMouseMove)
		window.addEventListener('mouseup', onMouseUp)
		return () => {
			window.removeEventListener('mousemove', onMouseMove)
			window.removeEventListener('mouseup', onMouseUp)
		}
	}, [])

	const scrollFields = FIELD_META.filter((f) => f.group === 'scroll')
	const carouselFields = FIELD_META.filter((f) => f.group === 'carousel')

	const copyToClipboard = useCallback(() => {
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
	}, [values])

	return (
		<div
			style={{
				position: 'fixed',
				left: pos.x,
				top: pos.y,
				zIndex: 99999,
				width: collapsed ? 'auto' : 320,
				fontFamily: 'ui-monospace, monospace',
				fontSize: 11,
			}}
		>
			<div
				onMouseDown={onMouseDown}
				style={{
					background: '#0f172a',
					color: '#e2e8f0',
					padding: '6px 10px',
					cursor: 'grab',
					borderRadius: collapsed ? 6 : '6px 6px 0 0',
					border: '1px solid #334155',
					borderBottom: collapsed ? '1px solid #334155' : 'none',
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					userSelect: 'none',
				}}
			>
				<span style={{ fontWeight: 600, letterSpacing: '0.05em' }}>⚙ Parallax Tuner</span>
				<span style={{ display: 'flex', gap: 6 }}>
					<button onClick={copyToClipboard} style={btnStyle} title="Copy current values as consts">
						📋
					</button>
					<button onClick={reset} style={btnStyle} title="Reset to defaults">
						↺
					</button>
					<button onClick={() => setCollapsed(!collapsed)} style={btnStyle}>
						{collapsed ? '▼' : '▲'}
					</button>
				</span>
			</div>

			{!collapsed && (
				<div
					style={{
						background: '#1e293b',
						border: '1px solid #334155',
						borderTop: 'none',
						borderRadius: '0 0 6px 6px',
						padding: '8px 10px',
						maxHeight: '80vh',
						overflowY: 'auto',
					}}
				>
					<Group label="Scroll / Parallax">
						{scrollFields.map((f) => (
							<Field key={f.key} meta={f} value={values[f.key]} onChange={(v) => set(f.key, v as never)} />
						))}
					</Group>
					<Group label="Carousel Sizing">
						{carouselFields.map((f) => (
							<Field key={f.key} meta={f} value={values[f.key]} onChange={(v) => set(f.key, v as never)} />
						))}
					</Group>
				</div>
			)}
		</div>
	)
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div style={{ marginBottom: 8 }}>
			<div
				style={{
					color: '#67e8f9',
					fontSize: 10,
					fontWeight: 700,
					textTransform: 'uppercase',
					letterSpacing: '0.1em',
					marginBottom: 4,
					paddingBottom: 2,
					borderBottom: '1px solid #334155',
				}}
			>
				{label}
			</div>
			{children}
		</div>
	)
}

function Field({
	meta,
	value,
	onChange,
}: {
	meta: (typeof FIELD_META)[number]
	value: string | number
	onChange: (v: string | number) => void
}) {
	const isDefault = value === DEFAULTS[meta.key]

	if (meta.type === 'number') {
		return (
			<div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
				<label style={{ flex: '0 0 140px', color: isDefault ? '#94a3b8' : '#fbbf24', fontSize: 10 }}>
					{meta.label}
				</label>
				<input
					type="range"
					min={meta.min}
					max={meta.max}
					step={meta.step}
					value={value as number}
					onChange={(e) => onChange(parseFloat(e.target.value))}
					style={{ flex: 1, accentColor: '#22d3ee', height: 14 }}
				/>
				<input
					type="number"
					value={value as number}
					min={meta.min}
					max={meta.max}
					step={meta.step}
					onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
					style={{
						width: 52,
						background: '#0f172a',
						color: isDefault ? '#e2e8f0' : '#fbbf24',
						border: '1px solid #475569',
						borderRadius: 3,
						padding: '1px 4px',
						fontSize: 11,
						textAlign: 'right',
						fontFamily: 'inherit',
					}}
				/>
			</div>
		)
	}

	// String fields (aspect ratios, widths)
	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
			<label style={{ flex: '0 0 140px', color: isDefault ? '#94a3b8' : '#fbbf24', fontSize: 10 }}>
				{meta.label}
			</label>
			<input
				type="text"
				value={value as string}
				onChange={(e) => onChange(e.target.value)}
				style={{
					flex: 1,
					background: '#0f172a',
					color: isDefault ? '#e2e8f0' : '#fbbf24',
					border: '1px solid #475569',
					borderRadius: 3,
					padding: '2px 6px',
					fontSize: 11,
					fontFamily: 'inherit',
				}}
			/>
		</div>
	)
}

const btnStyle: React.CSSProperties = {
	background: 'none',
	border: 'none',
	color: '#94a3b8',
	cursor: 'pointer',
	fontSize: 13,
	padding: '0 2px',
	lineHeight: 1,
}

function toConstName(key: string): string {
	return key.replace(/([A-Z])/g, '_$1').toUpperCase()
}

import { createContext, useContext, useState, useCallback } from 'react'

export interface ParallaxTuning {
	// Parallax / scroll-fade
	containerHeightVh: number
	textPullupVh: number
	textTopPadVh: number
	overlapVh: number
	fadeStartVh: number
	fadeEndVh: number
	fadeScaleShrink: number
	fadeTranslateY: number
	fadeBlur: number
	// Carousel slide sizing
	desktopTeaserPx: number
	desktopGap: number
	mobileSlideWidth: string
	mobileAspect: string
}

export const DEFAULTS: ParallaxTuning = {
	containerHeightVh: 2.6,
	textPullupVh: 1.3,
	textTopPadVh: 0.2,
	overlapVh: 0.6,
	fadeStartVh: 2.0,
	fadeEndVh: 1.3,
	fadeScaleShrink: 0.08,
	fadeTranslateY: -40,
	fadeBlur: 30,
	desktopTeaserPx: 30,
	desktopGap: 12,
	mobileSlideWidth: '90%',
	mobileAspect: '16/11',
}

type TuningContextValue = {
	values: ParallaxTuning
	set: <K extends keyof ParallaxTuning>(key: K, value: ParallaxTuning[K]) => void
	reset: () => void
}

export const TuningContext = createContext<TuningContextValue>({
	values: DEFAULTS,
	set: () => {},
	reset: () => {},
})

export function useTuning() {
	return useContext(TuningContext)
}

export function useTuningState(): TuningContextValue {
	const [values, setValues] = useState<ParallaxTuning>({ ...DEFAULTS })

	const set = useCallback(
		<K extends keyof ParallaxTuning>(key: K, value: ParallaxTuning[K]) => {
			setValues((prev) => ({ ...prev, [key]: value }))
		},
		[],
	)

	const reset = useCallback(() => {
		setValues({ ...DEFAULTS })
	}, [])

	return { values, set, reset }
}

/** Metadata for each tuning field to drive the UI */
export interface FieldMeta {
	key: keyof ParallaxTuning
	label: string
	group: 'scroll' | 'carousel'
	type: 'number' | 'string'
	min?: number
	max?: number
	step?: number
}

export const FIELD_META: FieldMeta[] = [
	{ key: 'containerHeightVh', label: 'Container Height (vh×)', group: 'scroll', type: 'number', min: 1, max: 5, step: 0.1 },
	{ key: 'textPullupVh', label: 'Text Pull-up (vh×)', group: 'scroll', type: 'number', min: 0, max: 3, step: 0.1 },
	{ key: 'textTopPadVh', label: 'Text Top Pad (vh×)', group: 'scroll', type: 'number', min: 0, max: 1, step: 0.05 },
	{ key: 'overlapVh', label: 'Overlap (vh×)', group: 'scroll', type: 'number', min: 0, max: 2, step: 0.05 },
	{ key: 'fadeStartVh', label: 'Fade Start (vh×)', group: 'scroll', type: 'number', min: 0.5, max: 3, step: 0.05 },
	{ key: 'fadeEndVh', label: 'Fade End (vh×)', group: 'scroll', type: 'number', min: 0.5, max: 3, step: 0.05 },
	{ key: 'fadeScaleShrink', label: 'Fade Scale Shrink', group: 'scroll', type: 'number', min: 0, max: 0.5, step: 0.01 },
	{ key: 'fadeTranslateY', label: 'Fade Translate Y (px)', group: 'scroll', type: 'number', min: -100, max: 100, step: 5 },
	{ key: 'fadeBlur', label: 'Fade Blur (px)', group: 'scroll', type: 'number', min: 0, max: 40, step: 1 },
	{ key: 'desktopTeaserPx', label: 'Desktop Teaser (px)', group: 'carousel', type: 'number', min: 0, max: 300, step: 10 },
	{ key: 'desktopGap', label: 'Desktop Gap (px)', group: 'carousel', type: 'number', min: 0, max: 40, step: 2 },
	{ key: 'mobileSlideWidth', label: 'Mobile Slide Width', group: 'carousel', type: 'string' },
	{ key: 'mobileAspect', label: 'Mobile Aspect Ratio', group: 'carousel', type: 'string' },
]

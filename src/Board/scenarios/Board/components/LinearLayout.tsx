import { Children, type ReactNode } from 'react'

// Fallback for old browsers like Chrome 49 (detected by missing CSS Grid support), which
// neither resolve percentage heights inside flex items nor compute fit-content correctly.
// There the tile is absolutely positioned to fill its slot instead.
const LEGACY_ABSOLUTE_FALLBACK = [
	'supports-[not(display:grid)]:relative',
	'supports-[not(display:grid)]:[&>*]:absolute',
	'supports-[not(display:grid)]:[&>*]:top-0',
	'supports-[not(display:grid)]:[&>*]:right-0',
	'supports-[not(display:grid)]:[&>*]:bottom-0',
	'supports-[not(display:grid)]:[&>*]:left-0',
].join(' ')

type Props = {
	children: ReactNode
	direction: 'row' | 'col'
	fontScale?: string
}

export function LinearLayout({ children, direction, fontScale = '' }: Props) {
	const directionClass =
		direction === 'row'
			? 'flex-row [&>*:not(:first-child)]:ml-2.5'
			: 'flex-col [&>*:not(:first-child)]:mt-2.5'

	const childClass =
		direction === 'row'
			? 'flex-1 h-full'
			: `flex-1 supports-[display:grid]:max-h-content ${LEGACY_ABSOLUTE_FALLBACK}`

	return (
		<div className={`flex h-full overflow-hidden ${directionClass} ${fontScale}`}>
			{Children.map(children, (child) => (
				<div className={`${childClass} overflow-hidden`}>{child}</div>
			))}
		</div>
	)
}

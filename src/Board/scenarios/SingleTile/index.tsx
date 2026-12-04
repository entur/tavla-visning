import {
	BoardTile,
	DEFAULT_COLUMNS_ARRIVALS,
	DEFAULT_COLUMNS_DEPARTURES,
} from '@board/components/BoardTile'
import { useEffect } from 'react'
import { useBoardContext } from '@/Board/context'
import {
	resolveTileDataSource,
	type TileCacheStatus,
	useQuaysTileData,
	useReportCacheStatus,
	useStopPlaceTileData,
} from '@/Board/hooks/useTileData'
import type { TileVariants } from '@/Shared/components/Tile'
import type { TileDB } from '@/Shared/types/db-types/boards'

type Props = TileDB & {
	size?: TileVariants['size']
	onCacheStatusChange?: (tileId: string, cacheStatus: TileCacheStatus | null) => void
	onDisplayNameChange?: (name: string | undefined) => void
}

export function SingleTile(props: Props) {
	return resolveTileDataSource(props) === 'quays' ? (
		<QuaysTile {...props} />
	) : (
		<StopPlaceTile {...props} />
	)
}

function QuaysTile(props: Props) {
	const { isArrivals } = useBoardContext()
	const tileData = useQuaysTileData(props, isArrivals)

	useReportCacheStatus(props.uuid, tileData.fetchState, props.onCacheStatusChange)

	useEffect(() => {
		props.onDisplayNameChange?.(tileData.displayName)
	}, [props.onDisplayNameChange, tileData.displayName])

	return (
		<BoardTile
			{...tileData}
			columns={
				props.columns ?? (isArrivals ? DEFAULT_COLUMNS_ARRIVALS : DEFAULT_COLUMNS_DEPARTURES)
			}
			walkingDistance={props.walkingDistance}
			drivingDistance={props.drivingDistance}
			viewMode={props.viewMode}
			size={props.size}
		/>
	)
}

function StopPlaceTile(props: Props) {
	const { isArrivals } = useBoardContext()
	const tileData = useStopPlaceTileData(props, isArrivals)
	useReportCacheStatus(props.uuid, tileData.fetchState, props.onCacheStatusChange)

	useEffect(() => {
		props.onDisplayNameChange?.(tileData.displayName)
	}, [props.onDisplayNameChange, tileData.displayName])

	return (
		<BoardTile
			{...tileData}
			columns={
				props.columns ?? (isArrivals ? DEFAULT_COLUMNS_ARRIVALS : DEFAULT_COLUMNS_DEPARTURES)
			}
			walkingDistance={props.walkingDistance}
			drivingDistance={props.drivingDistance}
			viewMode={props.viewMode}
			size={props.size}
		/>
	)
}

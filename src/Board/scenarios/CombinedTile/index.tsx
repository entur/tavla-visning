import {
	BoardTile,
	DEFAULT_COMBINED_COLUMNS_ARRIVALS,
	DEFAULT_COMBINED_COLUMNS_DEPARTURES,
} from '@board/components/BoardTile'
import { CombinedTileDeviation } from '@board/scenarios/Table/components/StopPlaceDeviation'
import { useBoardContext } from '@/Board/context'
import {
	type TileCacheStatus,
	useCombinedTileData,
	useReportCacheStatus,
} from '@/Board/hooks/useTileData'
import type { TileVariants } from '@/Shared/components/Tile'
import type { TileDB } from '@/Shared/types/db-types/boards'

type Props = {
	combinedTile: TileDB[]
	size?: TileVariants['size']
	onCacheStatusChange?: (tileId: string, cacheStatus: TileCacheStatus | null) => void
}

export function CombinedTile({ combinedTile, size, onCacheStatusChange }: Props) {
	const { isArrivals } = useBoardContext()
	const tileData = useCombinedTileData(combinedTile, isArrivals)

	useReportCacheStatus('combined', tileData.fetchState, onCacheStatusChange)

	const situations = 'content' in tileData.fetchState ? tileData.fetchState.content.situations : []

	return (
		<BoardTile
			{...tileData}
			columns={isArrivals ? DEFAULT_COMBINED_COLUMNS_ARRIVALS : DEFAULT_COMBINED_COLUMNS_DEPARTURES}
			customDeviation={<CombinedTileDeviation situations={situations} />}
			size={size}
		/>
	)
}

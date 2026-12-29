import { CombinedTile } from '@board/scenarios/CombinedTile'
import { SingleTile } from '@board/scenarios/SingleTile'
import { Tile } from '@components/Tile'
import { ValidationInfoFilledIcon } from '@entur/icons'
import { LeadParagraph } from '@entur/typography/legacy'
import { useCallback, useState } from 'react'
import { BoardContext } from '@/Board/context'
import type { TileCacheStatus } from '@/Board/hooks/useTileData'
import { BoardLayout } from '@/Board/scenarios/Board/components/BoardLayout'
import { useServerNow } from '@/Shared/hooks/useServerNow'
import type { BoardDB } from '@/Shared/types/db-types/boards'
import { getUiLabel } from '@/Shared/utils/translations'
import { getFontScale } from './utils'

const CACHE_INFO_MESSAGE_THRESHOLD_MINUTES = 2

function Board({
	board,
	onDisplayNameChange,
}: {
	board: BoardDB
	onDisplayNameChange?: (name: string | undefined) => void
}) {
	const [cacheStatuses, setCacheStatuses] = useState<Record<string, TileCacheStatus>>({})
	const now = useServerNow()

	const handleCacheStatusChange = useCallback(
		(tileId: string, cacheStatus: TileCacheStatus | null) => {
			setCacheStatuses((prev) => {
				if (cacheStatus === null) {
					const { [tileId]: _removed, ...rest } = prev
					return rest
				}
				return { ...prev, [tileId]: cacheStatus }
			})
		},
		[],
	)

	if (!board.tiles?.length)
		return (
			<Tile state="no_data">
				<p>{getUiLabel('noStopPlacesAdded', board.language ?? 'nb')}</p>
			</Tile>
		)

	const tiles = board.tiles
	const fontScaleClass = getFontScale(board.meta?.fontSize)
	const language = board.language ?? 'nb'
	const tileCount = board.isCombinedTiles ? 1 : tiles.length

	const getTileSize = (tileIndex: number) => {
		if (tiles.length % 2 === 1 && tileIndex === 0) {
			return 'tall'
		}
		return 'normal'
	}

	const cachedLastUpdated = Object.values(cacheStatuses).map(({ lastUpdated }) => lastUpdated)
	const oldestLastUpdated = cachedLastUpdated.length ? Math.min(...cachedLastUpdated) : null
	const minutesAgo = oldestLastUpdated ? Math.floor((now - oldestLastUpdated) / 60000) : 0
	const showCacheInfoMessage =
		oldestLastUpdated !== null && minutesAgo >= CACHE_INFO_MESSAGE_THRESHOLD_MINUTES

	return (
		<BoardContext.Provider
			value={{
				boardId: board.id,
				isArrivals: board.isArrivals ?? false,
				language,
				tileCount,
			}}
		>
			{showCacheInfoMessage && (
				<div className="flex flex-row items-center gap-2" role="status">
					<ValidationInfoFilledIcon color="var(--info-color)" size={24} aria-hidden />
					<LeadParagraph className="m-0">
						{getUiLabel('offlineShowingCachedData', language).replace('{x}', String(minutesAgo))}
					</LeadParagraph>
				</div>
			)}
			<BoardLayout layout={board.layout} tileCount={tileCount} fontScale={fontScaleClass}>
				{board.isCombinedTiles ? (
					<CombinedTile
						key={tiles.map((tile) => tile.uuid).join('-')}
						combinedTile={tiles}
						size="tall"
						onCacheStatusChange={handleCacheStatusChange}
					/>
				) : (
					tiles.map((tile, index) => {
						return (
							<SingleTile
								key={tile.uuid}
								{...tile}
								size={getTileSize(index)}
								onCacheStatusChange={handleCacheStatusChange}
								onDisplayNameChange={onDisplayNameChange}
							/>
						)
					})
				)}
			</BoardLayout>
		</BoardContext.Provider>
	)
}

export { Board }

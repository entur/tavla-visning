import { DataFetchingFailed } from '@board/components/DataFetchingFailed'
import { TableHeader } from '@board/scenarios/Table/components/TableHeader'
import { Loader } from '@entur/loader'
import { type ReactNode, useEffect } from 'react'
import { useBoardContext } from '@/Board/context'
import type { CustomName, TileFetchState } from '@/Board/hooks/useTileData'
import { Table } from '@/Board/scenarios/Table'
import { ExpandedNextDeparture } from '@/Board/scenarios/Table/components/ExpandedNextDeparture/ExpandedNextDeparture'
import { StopPlaceQuayDeviation } from '@/Board/scenarios/Table/components/StopPlaceDeviation'
import { TileSituations } from '@/Board/scenarios/Table/components/TileSituations'
import { HasFetchErrorContext } from '@/Board/scenarios/Table/contexts'
import { Tile, type TileVariants } from '@/Shared/components/Tile'
import type {
	BoardDrivingDistanceDB,
	BoardWalkingDistanceDB,
	TileColumnDB,
	TileViewMode,
} from '@/Shared/types/db-types/boards'
import { reportError, reportWarning } from '@/Shared/utils/report'
import { getUiLabel } from '@/Shared/utils/translations'

interface BaseTileProps {
	fetchState: TileFetchState

	displayName?: string
	currentSituationIndex: number

	columns: TileColumnDB[]
	walkingDistance?: BoardWalkingDistanceDB
	drivingDistance?: BoardDrivingDistanceDB
	viewMode?: TileViewMode

	customHeader?: ReactNode
	customDeviation?: ReactNode
	customNames?: CustomName[]

	size?: TileVariants['size']
}

export const DEFAULT_COLUMNS_DEPARTURES: TileColumnDB[] = ['line', 'destination', 'time']

export const DEFAULT_COLUMNS_ARRIVALS: TileColumnDB[] = [
	'line',
	'fromStopPlace',
	'destination',
	'time',
]

export const DEFAULT_COMBINED_COLUMNS_DEPARTURES: TileColumnDB[] = [
	'line',
	'destination',
	'name',
	'platform',
	'time',
]

export const DEFAULT_COMBINED_COLUMNS_ARRIVALS: TileColumnDB[] = [
	'line',
	'fromStopPlace',
	'name',
	'platform',
	'time',
]

export function BoardTile({
	fetchState,
	displayName,
	currentSituationIndex,
	columns,
	walkingDistance,
	drivingDistance,
	viewMode,
	customHeader,
	customDeviation,
	customNames,
	size,
}: BaseTileProps) {
	const { isArrivals, language, boardId } = useBoardContext()
	const status = fetchState.status

	useEffect(() => {
		switch (status) {
			case 'stale':
				reportWarning(
					boardId ?? '',
					'showing_cached_data',
					'Fetch failed, showing cached departures/arrivals that have not expired.',
				)
				break
			case 'expired':
				reportError(
					boardId ?? '',
					'error_screen_cache_expired',
					'Showing error screen, all cached departures/arrivals have expired.',
				)
				break
			case 'failed':
				reportError(
					boardId ?? '',
					'error_screen_no_data',
					'Showing error screen, no departures/arrivals have been fetched yet.',
				)
				break
		}
	}, [status, boardId])

	if (fetchState.status === 'loading') {
		return (
			<Tile state="loading" size={size}>
				<Loader role="status">
					{getUiLabel(isArrivals ? 'loadingArrivals' : 'loadingDepartures', language)}
				</Loader>
			</Tile>
		)
	}

	if (fetchState.status === 'failed' || fetchState.status === 'expired') {
		return (
			<Tile state="error" size={size}>
				<DataFetchingFailed error={fetchState.error} language={language} />
			</Tile>
		)
	}

	const { estimatedCalls, situations, uniqueSituations } = fetchState.content
	const hasFetchError = fetchState.status === 'stale'

	if (estimatedCalls.length === 0) {
		return (
			<Tile state="empty" size={size}>
				<div className="overflow-hidden">
					{customHeader ??
						(displayName && (
							<TableHeader
								heading={displayName}
								walkingDistance={walkingDistance}
								drivingDistance={drivingDistance}
							/>
						))}

					{customDeviation ?? <StopPlaceQuayDeviation situations={situations} />}
				</div>
				<div className="flex grow min-h-[2.5em] w-full items-center justify-center text-center leading-em-base text-primary">
					{getUiLabel(isArrivals ? 'noArrivalsNearFuture' : 'noDeparturesNearFuture', language)}
				</div>
			</Tile>
		)
	}

	const [nextDeparture, ...remainingDepartures] = estimatedCalls
	const showExpandedNextDeparture = viewMode === 'expandNextDeparture'
	const tableDepartures = showExpandedNextDeparture ? remainingDepartures : estimatedCalls
	const currentVisibleSituationId = uniqueSituations?.[currentSituationIndex]?.situation.id

	return (
		<Tile state="data" size={size}>
			<div className="relative overflow-hidden h-full">
				{customHeader ??
					(displayName && (
						<TableHeader
							heading={displayName}
							walkingDistance={walkingDistance}
							drivingDistance={drivingDistance}
						/>
					))}

				<div className="mb-4">
					{customDeviation ?? <StopPlaceQuayDeviation situations={situations} />}
				</div>

				<HasFetchErrorContext.Provider value={hasFetchError}>
					{showExpandedNextDeparture && (
						<ExpandedNextDeparture
							departure={nextDeparture}
							stopPlaceSituations={situations}
							currentVisibleSituationId={currentVisibleSituationId}
							numberOfVisibleSituations={uniqueSituations?.length}
							showPlatform={columns.includes('platform')}
						/>
					)}

					{(!showExpandedNextDeparture || tableDepartures.length > 0) && (
						<Table
							columns={columns}
							departures={tableDepartures}
							stopPlaceSituations={situations}
							currentVisibleSituationId={currentVisibleSituationId}
							numberOfVisibleSituations={uniqueSituations?.length}
							customNames={customNames}
						/>
					)}
				</HasFetchErrorContext.Provider>

				{uniqueSituations && uniqueSituations.length > 0 && (
					<TileSituations
						situation={uniqueSituations[currentSituationIndex]?.situation}
						currentSituationNumber={currentSituationIndex}
						numberOfSituations={uniqueSituations.length}
						cancelledDeparture={uniqueSituations[currentSituationIndex]?.cancellation ?? false}
						transportModeList={uniqueSituations[currentSituationIndex]?.transportModeList}
						publicCodeList={uniqueSituations[currentSituationIndex]?.publicCodeList}
					/>
				)}
			</div>
		</Tile>
	)
}

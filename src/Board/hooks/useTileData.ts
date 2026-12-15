import {
	combineSituations,
	getAccumulatedTileSituations,
	type TileSituation,
} from '@board/scenarios/Board/utils'
import { useCycler } from '@board/scenarios/Table/useCycler'
import { useEffect } from 'react'
import { useBoardContext } from '@/Board/context'
import { GetQuayQuery, StopPlaceQuery } from '@/graphql'
import { useQueries, useQuery } from '@/Shared/hooks/useQuery'
import { useServerNow } from '@/Shared/hooks/useServerNow'
import type { FilterQuayDB, TileDB } from '@/Shared/types/db-types/boards'
import { getPlatformLabel } from '@/Shared/utils/translations'
import type { TDepartureFragment, TSituationFragment } from '@/types/graphql-operations'
import type { TEstimatedCallFilterInput, TTransportMode } from '@/types/graphql-schema'

export type TDepartureWithTileUuid = TDepartureFragment & { tileUuid?: string }
export type TSituationWithOrigin = TSituationFragment & { origin?: string }

export type CustomName = {
	uuid: string
	customName: string
}

export type TileContent = {
	estimatedCalls: TDepartureFragment[]
	situations: TSituationFragment[]
	uniqueSituations: TileSituation[]
}

export type TileFetchState =
	| { status: 'loading' }
	| { status: 'failed'; error?: Error }
	| { status: 'fresh'; content: TileContent; lastUpdated: number }
	| { status: 'stale'; content: TileContent; error: Error; lastUpdated: number }
	| { status: 'expired'; error: Error; lastUpdated: number }

export type TileFetchInput = {
	isLoading: boolean
	error?: Error
	hasData: boolean
	hasReceivedDepartures: boolean
	content: TileContent
	lastUpdated?: number
}

/**
 * Works out the fetch state of a tile from its raw fetch flags and content.
 *
 * @param input Raw fetch flags, content and `lastUpdated` from the tile hooks
 * @returns The tile's `TileFetchState`
 */
export function getTileFetchState({
	isLoading,
	error,
	hasData,
	hasReceivedDepartures,
	content,
	lastUpdated,
}: TileFetchInput): TileFetchState {
	if (!hasData || lastUpdated === undefined) {
		return isLoading ? { status: 'loading' } : { status: 'failed', error }
	}
	if (error && hasReceivedDepartures && content.estimatedCalls.length === 0) {
		return { status: 'expired', error, lastUpdated }
	}
	if (error) {
		return { status: 'stale', content, error, lastUpdated }
	}
	return { status: 'fresh', content, lastUpdated }
}

export type TileCacheStatus = {
	status: 'stale' | 'expired'
	lastUpdated: number
}

/**
 * Gets the cache status of a tile, or null if it is not showing cached data.
 *
 * @param fetchState The tile's fetch state
 * @returns The status and `lastUpdated` if the tile is `stale` or `expired`, otherwise null
 */
export function getCacheStatus(fetchState: TileFetchState): TileCacheStatus | null {
	if (fetchState.status === 'stale' || fetchState.status === 'expired') {
		return { status: fetchState.status, lastUpdated: fetchState.lastUpdated }
	}
	return null
}

/**
 * Reports a tile's cache status when it changes, and removes it on unmount.
 *
 * @param tileId Id the status is reported under
 * @param fetchState The tile's fetch state
 * @param onCacheStatusChange Callback from `Board` that receives the status, or null
 */
export function useReportCacheStatus(
	tileId: string,
	fetchState: TileFetchState,
	onCacheStatusChange?: (tileId: string, cacheStatus: TileCacheStatus | null) => void,
) {
	const cacheStatus = getCacheStatus(fetchState)
	const status = cacheStatus?.status
	const lastUpdated = cacheStatus?.lastUpdated

	useEffect(() => {
		onCacheStatusChange?.(
			tileId,
			status && lastUpdated !== undefined ? { status, lastUpdated } : null,
		)
		return () => {
			onCacheStatusChange?.(tileId, null)
		}
	}, [onCacheStatusChange, tileId, status, lastUpdated])
}

type TileData = {
	displayName?: string
	customNames?: CustomName[]
	currentSituationIndex: number
	fetchState: TileFetchState
}

export type TileDataSource = 'quays' | 'stopPlace'

const ARRIVAL_HOLD_TIME_MINUTES = -5
const DEFAULT_NUMBER_OF_DEPARTURES = 20

/**
 * Filters out departures that have already passed the current time.
 *
 * For arrivals, the departure stays visible for a few minutes after the expected arrival time,
 * see `ARRIVAL_HOLD_TIME_MINUTES`.
 *
 * @param departures Departures to filter
 * @param now Current time (ms) to filter the departures against
 * @param isArrivals Whether to compare arrival time (true) or departure time (false)
 * @returns The departures to show on the board
 */
function filterPastDepartures(
	departures: TDepartureFragment[],
	now: number,
	isArrivals?: boolean,
): TDepartureFragment[] {
	return departures.filter((departure) => {
		const holdTime = isArrivals ? now + ARRIVAL_HOLD_TIME_MINUTES * 60 * 1000 : now
		const time = isArrivals ? departure.expectedArrivalTime : departure.expectedDepartureTime
		return new Date(time).getTime() >= holdTime
	})
}

/**
 * Determines which data source to use when fetching departures for a given tile.
 *
 * A quaysFilter with 0 selected quays is treated as a whole stop place (stopPlace), not quays.
 *
 * @param tile Tile (or a subset of its fields) to get the data source for
 * @returns 'quays' if there are specific quays to query, otherwise 'stopPlace'
 */
export function resolveTileDataSource(tile: Pick<TileDB, 'filter'>): TileDataSource {
	return tile.filter?.type === 'quaysFilter' && tile.filter.quays.length > 0 ? 'quays' : 'stopPlace'
}

/**
 * Gets the list of quays a tile should be queried against.
 *
 * @param tile Tile (or a subset of its fields) to get quays for
 * @returns Quays from filter.quays if set, otherwise an empty array
 */
export function getQuaysToQuery(tile: Pick<TileDB, 'filter'>): FilterQuayDB[] {
	if (tile.filter?.type === 'quaysFilter') return tile.filter.quays
	return []
}

/**
 * Gets the line and transport mode filter for a tile with a stopPlace filter.
 *
 * @param tile Tile (or a subset of its fields) to get the filter from
 * @returns Selected lines and transport modes if the tile has a stopPlaceFilter, otherwise an empty object
 */
export function getStopPlaceFilterValues(tile: Pick<TileDB, 'filter'>): {
	selectedLines?: string[]
	selectedTransportModes?: TTransportMode[]
} {
	if (tile.filter?.type === 'stopPlaceFilter') {
		return {
			selectedLines: tile.filter.selectedLines,
			selectedTransportModes: tile.filter.selectedTransportModes,
		}
	}
	return {}
}

/**
 * Builds the filter for which departures to fetch, based on selected lines and transport modes.
 *
 * Creates an array with one filter object holding an array of selected lines and an array of selected transport modes.
 * Lines and transport modes are OR'ed, since they are in the same select array.
 *
 * Shape of the returned filter object:
 * [
 *   {
 *     select: [
 *       { lines: string[] },
 *       { transportModes: { transportMode: TTransportMode }[] }
 *     ]
 *   }
 * ]
 *
 * @param selectedLines Specific lines to include in the filter
 * @param selectedTransportModes Transport modes to include in the filter
 * @returns undefined if no filter is set, otherwise an array of filter objects
 */
export function buildEstimatedCallFilters(
	selectedLines?: string[],
	selectedTransportModes?: TTransportMode[],
): TEstimatedCallFilterInput[] | undefined {
	const lineFilter = selectedLines?.length ? { lines: selectedLines } : undefined

	const modeFilter = selectedTransportModes?.length
		? { transportModes: selectedTransportModes.map((transportMode) => ({ transportMode })) }
		: undefined

	const select = [lineFilter, modeFilter].filter(isNotNullOrUndefined)

	return select.length > 0 ? [{ select }] : undefined
}

/**
 * Fetches departure data for a tile that points to one or more specific quays.
 *
 * Queries each quay individually via the `getQuay` query, merges departures and situations across
 * the quays, filters out past departures and sorts the rest by time.
 *
 * @param tile Tile configuration (filter, quays, offset, name) to fetch departure data for
 * @param isArrivals Whether the view shows arrivals (true) or departures (false/undefined)
 * @returns Combined departure and situation data for the tile, including its fetch state
 */
export function useQuaysTileData(
	{ filter, offset, displayName, name }: TileDB,
	isArrivals?: boolean,
): TileData {
	const { boardId } = useBoardContext()
	const now = useServerNow()
	const quaysToQuery = getQuaysToQuery({ filter })
	const hasSelectedQuays = quaysToQuery.length > 0

	const quayQueries = hasSelectedQuays
		? quaysToQuery.map((q) => ({
				query: GetQuayQuery,
				variables: {
					quayId: q.id,
					filters: buildEstimatedCallFilters(q.selectedLines),
					arrivalDeparture: isArrivals ? ('arrivals' as const) : undefined,
				},
				options: {
					poll: true,
					offset: (offset ?? 0) + (isArrivals ? ARRIVAL_HOLD_TIME_MINUTES : 0),
				},
			}))
		: []

	const {
		data: quaysData,
		fetchedAt: quaysFetchedAt,
		isLoading: quaysLoading,
		error: quaysError,
	} = useQueries(quayQueries, boardId)

	const quayResults = quaysData?.map((d) => d?.quay).filter(isNotNullOrUndefined) ?? []

	const quaysSituations = quayResults.flatMap((quay) => {
		const spSituations = quay.stopPlace?.situations ?? []
		const qSituations = quay.situations ?? []
		return [...spSituations, ...qSituations]
	})

	const departures = filterPastDepartures(
		quayResults
			.flatMap((quay) => quay.estimatedCalls)
			.filter(isNotNullOrUndefined)
			.sort((a, b) => {
				const timeA = isArrivals ? a.expectedArrivalTime : a.expectedDepartureTime
				const timeB = isArrivals ? b.expectedArrivalTime : b.expectedDepartureTime
				return new Date(timeA).getTime() - new Date(timeB).getTime()
			}),
		now,
		isArrivals,
	)

	const accumulatedQuaysSituations = getAccumulatedTileSituations(departures, quaysSituations)

	const quaysSituationIndex = useCycler(accumulatedQuaysSituations ?? [], 10000)

	return {
		displayName: (displayName ?? name) || quayResults[0]?.name,
		currentSituationIndex: quaysSituationIndex,
		fetchState: getTileFetchState({
			isLoading: quaysLoading,
			error: quaysError,
			hasData: quayResults.length > 0,
			hasReceivedDepartures: quayResults.some((quay) => quay.estimatedCalls.length > 0),
			content: {
				estimatedCalls: departures,
				situations: quaysSituations ?? [],
				uniqueSituations: accumulatedQuaysSituations,
			},
			lastUpdated: quaysFetchedAt,
		}),
	}
}

/**
 * Fetches departure data for a tile that shows a whole stop place.
 *
 * Queries the stop place via the `StopPlace` query, filters out past departures, and combines
 * situations from the stop place with situations from any selected quays.
 *
 * @param tile Tile data to fetch departure data for
 * @param isArrivals Whether the view shows arrivals (true) or departures (false)
 * @returns Combined departure and situation data for the tile, including its fetch state
 */
export function useStopPlaceTileData(
	{ stopPlaceId, filter, offset, displayName, name }: TileDB,
	isArrivals?: boolean,
): TileData {
	const { language, boardId } = useBoardContext()
	const now = useServerNow()
	const { selectedLines, selectedTransportModes } = getStopPlaceFilterValues({ filter })

	const {
		data: stopPlaceData,
		fetchedAt: stopPlaceFetchedAt,
		isLoading: stopPlaceLoading,
		error: stopPlaceError,
	} = useQuery(
		StopPlaceQuery,
		{
			stopPlaceId: stopPlaceId,
			filters: buildEstimatedCallFilters(selectedLines, selectedTransportModes),
			numberOfDepartures: DEFAULT_NUMBER_OF_DEPARTURES,
			arrivalDeparture: isArrivals ? ('arrivals' as const) : undefined,
		},
		{
			poll: true,
			offset: (offset ?? 0) + (isArrivals ? ARRIVAL_HOLD_TIME_MINUTES : 0),
			boardId,
		},
	)

	const filteredCalls = filterPastDepartures(
		stopPlaceData?.stopPlace?.estimatedCalls ?? [],
		now,
		isArrivals,
	).slice(0, DEFAULT_NUMBER_OF_DEPARTURES)

	const relevantQuays = (stopPlaceData?.stopPlace?.quays ?? []).filter(isNotNullOrUndefined)

	const platformLabel = getPlatformLabel(
		(stopPlaceData?.stopPlace?.transportMode ?? []).filter(isNotNullOrUndefined),
		language,
	)

	const selectedQuaysSituations: TSituationWithOrigin[] = relevantQuays.flatMap((quay) =>
		quay.situations.map((situation) => ({
			...situation,
			origin: quay.publicCode ? `${platformLabel} ${quay.publicCode}` : undefined,
		})),
	)

	const situations = combineSituations([
		...(stopPlaceData?.stopPlace?.situations ?? []),
		...selectedQuaysSituations,
	])

	const stopPlaceSituations = getAccumulatedTileSituations(filteredCalls, situations)

	const currentSituationIndex = useCycler(stopPlaceSituations ?? [], 10000)

	return {
		displayName: (displayName ?? name) || stopPlaceData?.stopPlace?.name,
		currentSituationIndex,
		fetchState: getTileFetchState({
			isLoading: stopPlaceLoading,
			error: stopPlaceError,
			hasData: !!stopPlaceData?.stopPlace,
			hasReceivedDepartures: (stopPlaceData?.stopPlace?.estimatedCalls?.length ?? 0) > 0,
			content: {
				estimatedCalls: filteredCalls,
				situations,
				uniqueSituations: stopPlaceSituations ?? [],
			},
			lastUpdated: stopPlaceFetchedAt,
		}),
	}
}

/**
 * Fetches and merges departure data for several tiles into one combined view (CombinedTile).
 *
 * Results from all tiles are merged, sorted by time and filtered for past departures, while
 * situations are combined and deduplicated across the tiles.
 *
 * @param combinedTile The tiles to combine into one view
 * @param isArrivals Whether the view shows arrivals (true) or departures (false)
 * @returns Combined departure and situation data for the combined tile, including its fetch state
 */
export function useCombinedTileData(combinedTile: TileDB[], isArrivals?: boolean): TileData {
	const { boardId } = useBoardContext()
	const now = useServerNow()
	const arrivalDeparture = isArrivals ? ('arrivals' as const) : undefined
	const holdTimeOffset = isArrivals ? ARRIVAL_HOLD_TIME_MINUTES : 0

	const tileDataSource = (tile: TileDB): TileDataSource => resolveTileDataSource(tile)
	const isQuayTile = (tile: TileDB) => tileDataSource(tile) === 'quays'

	const quayQueryMeta = combinedTile.filter(isQuayTile).flatMap((tile) =>
		getQuaysToQuery(tile).map((q) => ({
			query: GetQuayQuery,
			variables: {
				quayId: q.id,
				filters: buildEstimatedCallFilters(q.selectedLines),
				arrivalDeparture,
			},
			options: { poll: true, offset: (tile.offset ?? 0) + holdTimeOffset },
			tileUuid: tile.uuid,
		})),
	)

	const quayQueries = quayQueryMeta.map(({ tileUuid: _, ...q }) => q)

	const stopPlaceQueryMeta = combinedTile
		.filter((tile) => !isQuayTile(tile))
		.map((tile) => {
			const { selectedLines, selectedTransportModes } = getStopPlaceFilterValues(tile)
			return {
				query: StopPlaceQuery,
				variables: {
					stopPlaceId: tile.stopPlaceId,
					filters: buildEstimatedCallFilters(selectedLines, selectedTransportModes),
					numberOfDepartures: DEFAULT_NUMBER_OF_DEPARTURES,
					arrivalDeparture,
				},
				options: { offset: (tile.offset ?? 0) + holdTimeOffset, poll: true },
				tile,
			}
		})

	const stopPlaceQueries = stopPlaceQueryMeta.map(({ tile: _, ...q }) => q)

	const {
		data: stopPlaceData,
		fetchedAt: stopPlaceFetchedAt,
		error: stopPlaceError,
		isLoading: stopPlaceLoading,
	} = useQueries(stopPlaceQueries, boardId)

	const {
		data: quaysData,
		fetchedAt: quaysFetchedAt,
		error: quaysError,
		isLoading: quaysLoading,
	} = useQueries(quayQueries, boardId)

	const estimatedCalls = [
		...(stopPlaceData?.flatMap((data, index) => {
			const tile = stopPlaceQueryMeta[index]?.tile

			return (data.stopPlace?.estimatedCalls ?? []).map((call) => ({
				...call,
				tileUuid: tile?.uuid,
			}))
		}) ?? []),
		...(quaysData?.flatMap((data, index) => {
			const meta = quayQueryMeta[index]
			return (data?.quay?.estimatedCalls ?? []).map((call) => ({
				...call,
				tileUuid: meta?.tileUuid,
			}))
		}) ?? []),
	]

	const departures = filterPastDepartures(
		(estimatedCalls.filter(isNotNullOrUndefined) ?? []).sort((a, b) => {
			const timeA = isArrivals ? a.expectedArrivalTime : a.expectedDepartureTime
			const timeB = isArrivals ? b.expectedArrivalTime : b.expectedDepartureTime
			return new Date(timeA).getTime() - new Date(timeB).getTime()
		}),
		now,
		isArrivals,
	)

	const situations: TSituationWithOrigin[] = [
		...(stopPlaceData?.flatMap((data) => {
			const origin = data?.stopPlace?.name ?? ''
			const situations = data?.stopPlace?.situations ?? []
			return situations.map((situation) => ({
				origin,
				...situation,
			}))
		}) ?? []),
		...(quaysData?.flatMap((data) => {
			const quay = data?.quay
			if (!quay) return []
			const origin = quay.name ?? ''
			const quaySituations = quay.situations ?? []
			const spSituations = quay.stopPlace?.situations ?? []
			return [...quaySituations, ...spSituations].map((situation) => ({
				origin,
				...situation,
			}))
		}) ?? []),
	]

	const combinedSituations = combineSituations(situations)
	const uniqueSituations = getAccumulatedTileSituations(departures, combinedSituations)
	const currentSituationIndex = useCycler(uniqueSituations ?? [], 10000)

	const customNames: CustomName[] = combinedTile
		.map((tile) => (tile.displayName ? { uuid: tile.uuid, customName: tile.displayName } : null))
		.filter(isNotNullOrUndefined) as CustomName[]

	const fetchedAtValues = [stopPlaceFetchedAt, quaysFetchedAt].filter(isNotNullOrUndefined)
	const lastUpdated = fetchedAtValues.length ? Math.min(...fetchedAtValues) : undefined

	return {
		displayName: undefined,
		customNames,
		currentSituationIndex,
		fetchState: getTileFetchState({
			isLoading: stopPlaceLoading || quaysLoading,
			error: stopPlaceError || quaysError,
			hasData: !!(stopPlaceData?.length || quaysData?.length),
			hasReceivedDepartures: estimatedCalls.length > 0,
			content: {
				estimatedCalls: departures,
				situations: combinedSituations,
				uniqueSituations: uniqueSituations ?? [],
			},
			lastUpdated,
		}),
	}
}

/**
 * Type-safe filter predicate that removes null and undefined from an array.
 *
 * @param value The value to check
 * @returns true if the value is neither null nor undefined
 */
function isNotNullOrUndefined<T>(value: T | null | undefined): value is T {
	return value !== null && value !== undefined
}

import { describe, expect, it } from 'vitest'
import {
	buildEstimatedCallFilters,
	getCacheStatus,
	getQuaysToQuery,
	getStopPlaceFilterValues,
	getTileFetchState,
	resolveTileDataSource,
	type TileContent,
	type TileFetchInput,
	type TileFetchState,
} from '@/Board/hooks/useTileData'
import type { FilterQuayDB } from '@/Shared/types/db-types/boards'
import type { TDepartureFragment } from '@/types/graphql-operations'

/* Minimal fixture for FilterQuayDB — quaysFilter.quays bruker selectedLines. */
const filterQuay = (id: string): FilterQuayDB => ({ id, selectedLines: [] })

describe('resolveTileDataSource', () => {
	it('velger stopPlace når tile ikke har filter', () => {
		expect(resolveTileDataSource({})).toBe('stopPlace')
	})

	it('velger quays når quaysFilter har valgte quays', () => {
		expect(
			resolveTileDataSource({ filter: { type: 'quaysFilter', quays: [filterQuay('Q1')] } }),
		).toBe('quays')
	})

	it('velger stopPlace for stopPlaceFilter', () => {
		expect(
			resolveTileDataSource({
				filter: { type: 'stopPlaceFilter', selectedLines: [], selectedTransportModes: [] },
			}),
		).toBe('stopPlace')
	})

	it('tolker quaysFilter uten quays som alle platformer, og velger stopPlace', () => {
		expect(resolveTileDataSource({ filter: { type: 'quaysFilter', quays: [] } })).toBe('stopPlace')
	})
})

describe('getQuaysToQuery', () => {
	it('bruker quays fra filter når quaysFilter er satt', () => {
		const filterQuays = [filterQuay('F1')]
		expect(getQuaysToQuery({ filter: { type: 'quaysFilter', quays: filterQuays } })).toBe(
			filterQuays,
		)
	})

	it('returnerer tom liste for stopPlaceFilter', () => {
		expect(
			getQuaysToQuery({
				filter: { type: 'stopPlaceFilter', selectedLines: [], selectedTransportModes: [] },
			}),
		).toEqual([])
	})

	it('returnerer tom liste når filter mangler', () => {
		expect(getQuaysToQuery({})).toEqual([])
	})
})

describe('getStopPlaceFilterValues', () => {
	it('henter selectedLines og selectedTransportModes fra stopPlaceFilter', () => {
		expect(
			getStopPlaceFilterValues({
				filter: {
					type: 'stopPlaceFilter',
					selectedLines: ['RUT:Line:1'],
					selectedTransportModes: ['bus'],
				},
			}),
		).toEqual({ selectedLines: ['RUT:Line:1'], selectedTransportModes: ['bus'] })
	})

	it('returnerer tomt objekt for quaysFilter', () => {
		expect(
			getStopPlaceFilterValues({ filter: { type: 'quaysFilter', quays: [filterQuay('Q1')] } }),
		).toEqual({})
	})

	it('returnerer tomt objekt når filter mangler', () => {
		expect(getStopPlaceFilterValues({})).toEqual({})
	})
})

describe('buildEstimatedCallFilters', () => {
	it('returnerer undefined uten lines eller modes', () => {
		expect(buildEstimatedCallFilters()).toBeUndefined()
	})

	it('returnerer undefined når lines og modes er tomme lister', () => {
		expect(buildEstimatedCallFilters([], [])).toBeUndefined()
	})

	it('filtrerer på lines når bare linjer er satt', () => {
		expect(buildEstimatedCallFilters(['RUT:Line:1', 'RUT:Line:2'])).toEqual([
			{ select: [{ lines: ['RUT:Line:1', 'RUT:Line:2'] }] },
		])
	})

	it('filtrerer på transportModes når bare moduser er satt', () => {
		expect(buildEstimatedCallFilters(undefined, ['bus', 'rail'])).toEqual([
			{ select: [{ transportModes: [{ transportMode: 'bus' }, { transportMode: 'rail' }] }] },
		])
	})

	it('kombinerer line og modes i to ulike select, for å støtte OR-logikk', () => {
		expect(buildEstimatedCallFilters(['RUT:Line:1'], ['bus'])).toEqual([
			{ select: [{ lines: ['RUT:Line:1'] }, { transportModes: [{ transportMode: 'bus' }] }] },
		])
	})

	it('hopper over lines i select når listen er tom, selv om modes er satt', () => {
		expect(buildEstimatedCallFilters([], ['bus'])).toEqual([
			{ select: [{ transportModes: [{ transportMode: 'bus' }] }] },
		])
	})
})

const departure = {} as TDepartureFragment
const contentWith = (count: number): TileContent => ({
	estimatedCalls: Array.from({ length: count }, () => departure),
	situations: [],
	uniqueSituations: [],
})
const fetchError = new Error('Failed to fetch')
const LAST_UPDATED = 1_700_000_000_000

const input = (overrides: Partial<TileFetchInput> = {}): TileFetchInput => ({
	isLoading: false,
	error: undefined,
	hasData: true,
	hasReceivedDepartures: true,
	content: contentWith(3),
	lastUpdated: LAST_UPDATED,
	...overrides,
})

describe('getTileFetchState', () => {
	it('er loading når første henting pågår', () => {
		expect(getTileFetchState(input({ isLoading: true, hasData: false }))).toEqual({
			status: 'loading',
		})
	})

	it('er loading uten data selv om en feil er satt, så lenge hentingen pågår', () => {
		expect(
			getTileFetchState(input({ isLoading: true, hasData: false, error: fetchError })).status,
		).toBe('loading')
	})

	it('er failed med feil når første henting feiler', () => {
		expect(getTileFetchState(input({ hasData: false, error: fetchError }))).toEqual({
			status: 'failed',
			error: fetchError,
		})
	})

	it('er failed uten feil når hentingen lykkes men ikke gir noe stoppested', () => {
		expect(getTileFetchState(input({ hasData: false }))).toEqual({
			status: 'failed',
			error: undefined,
		})
	})

	it('er fresh når siste henting lyktes', () => {
		const content = contentWith(3)
		expect(getTileFetchState(input({ content }))).toEqual({
			status: 'fresh',
			content,
			lastUpdated: LAST_UPDATED,
		})
	})

	it('er fresh mens en ny henting pågår i bakgrunnen', () => {
		expect(getTileFetchState(input({ isLoading: true })).status).toBe('fresh')
	})

	it('er fresh med 0 avganger når stoppet ikke har avganger', () => {
		expect(
			getTileFetchState(input({ hasReceivedDepartures: false, content: contentWith(0) })).status,
		).toBe('fresh')
	})

	it('er stale når hentingen feiler og lagrede avganger gjenstår', () => {
		const content = contentWith(2)
		expect(getTileFetchState(input({ error: fetchError, content }))).toEqual({
			status: 'stale',
			content,
			error: fetchError,
			lastUpdated: LAST_UPDATED,
		})
	})

	it('er stale, ikke expired, med 0 avganger når det aldri har vært avganger', () => {
		expect(
			getTileFetchState(
				input({ error: fetchError, hasReceivedDepartures: false, content: contentWith(0) }),
			).status,
		).toBe('stale')
	})

	it('er expired når hentingen feiler og alle lagrede avganger er passert', () => {
		expect(getTileFetchState(input({ error: fetchError, content: contentWith(0) }))).toEqual({
			status: 'expired',
			error: fetchError,
			lastUpdated: LAST_UPDATED,
		})
	})

	it('går tilbake til fresh når hentingen lykkes igjen etter expired', () => {
		expect(getTileFetchState(input({ error: fetchError, content: contentWith(0) })).status).toBe(
			'expired',
		)
		expect(getTileFetchState(input({ content: contentWith(4) })).status).toBe('fresh')
	})
})

describe('getCacheStatus', () => {
	const content = contentWith(1)

	it.each<[string, TileFetchState, ReturnType<typeof getCacheStatus>]>([
		['loading', { status: 'loading' }, null],
		['failed', { status: 'failed', error: fetchError }, null],
		['fresh', { status: 'fresh', content, lastUpdated: LAST_UPDATED }, null],
		[
			'stale',
			{ status: 'stale', content, error: fetchError, lastUpdated: LAST_UPDATED },
			{ status: 'stale', lastUpdated: LAST_UPDATED },
		],
		[
			'expired',
			{ status: 'expired', error: fetchError, lastUpdated: LAST_UPDATED },
			{ status: 'expired', lastUpdated: LAST_UPDATED },
		],
	])('%s', (_, fetchState, expected) => {
		expect(getCacheStatus(fetchState)).toEqual(expected)
	})
})

import type { EndpointNames } from '@assets/env'
import { reportError, reportSuccess } from '@shared/utils/report'
import { getServerNow } from '@shared/utils/serverTime'
import useSWR from 'swr'
import type { TypedDocumentString } from '@/graphql'
import { fetcher } from '@/graphql/utils'

type Timestamped<Data> = { result: Data; fetchedAt: number }

export type UseQueryOptions = {
	poll: boolean
	endpoint: EndpointNames
	offset?: number
	enabled?: boolean
	boardId?: string
}

export function useQuery<Data, Variables>(
	query: TypedDocumentString<Data, Variables>,
	variables: Variables,
	options?: Partial<UseQueryOptions>,
) {
	const mergedOptions: UseQueryOptions = {
		poll: false,
		endpoint: 'journey-planner',
		enabled: true,
		...options,
	}

	const shouldFetch = mergedOptions.enabled !== false
	const key: [TypedDocumentString<Data, Variables>, Variables, EndpointNames, number] = [
		query,
		variables,
		mergedOptions.endpoint,
		mergedOptions.offset ?? 0,
	]

	const { data, error, isLoading } = useSWR<Timestamped<Data>>(
		shouldFetch ? key : null,
		() =>
			fetcher<Data, Variables>(key)
				.then((res) => {
					reportSuccess(mergedOptions.boardId ?? '', 'fetch_journey_planner')
					return { result: res, fetchedAt: getServerNow() }
				})
				.catch((err) => {
					reportError(
						mergedOptions.boardId ?? '',
						'fetch_journey_planner',
						err.message || 'Unknown error',
						err.name,
					)
					throw err
				}),
		{
			revalidateOnFocus: true,
			revalidateOnReconnect: true,
			refreshWhenOffline: true,
			refreshInterval: mergedOptions.poll ? 30000 : undefined,
			keepPreviousData: true,
		},
	)

	return { data: data?.result, fetchedAt: data?.fetchedAt, error, isLoading }
}
export type Query<Data, Variables> = {
	query: TypedDocumentString<Data, Variables>
	variables: Variables
	options?: Partial<UseQueryOptions>
}

export function useQueries<Data, Variables>(
	queries: Array<Query<Data, Variables>>,
	boardId?: string,
) {
	const swrOptions = {
		revalidateOnFocus: true,
		revalidateOnReconnect: true,
		refreshWhenOffline: true,
		refreshInterval: 30000,
		keepPreviousData: true,
	}
	const endpointName = 'journey-planner'

	const { data, error, isLoading } = useSWR(
		queries,
		(queries) =>
			Promise.all(
				queries.map((query) =>
					fetcher([query.query, query.variables, endpointName, query.options?.offset ?? 0]),
				),
			)
				.then((res) => {
					reportSuccess(boardId ?? '', 'fetch_journey_planner')
					return { result: res, fetchedAt: getServerNow() }
				})
				.catch((err) => {
					reportError(
						boardId ?? '',
						'fetch_journey_planner',
						err.message || 'Unknown error',
						err.name,
					)
					throw err
				}),
		swrOptions,
	)

	return { data: data?.result, fetchedAt: data?.fetchedAt, error, isLoading }
}

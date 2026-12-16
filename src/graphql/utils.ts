import { CLIENT_NAME, type EndpointNames, GRAPHQL_ENDPOINTS } from '@/Shared/assets/env'
import { getServerNow } from '@/Shared/utils/serverTime'
import { addMinutesToDate, formatDateToISO } from '@/Shared/utils/time'
import type { TypedDocumentString } from './index'

async function fetchWithTimeout(
	url: RequestInfo | URL,
	options: RequestInit | undefined,
	timeout = 15000,
) {
	const controller = new AbortController()
	const signal = controller.signal

	const timeoutScheduler = setTimeout(() => controller.abort(), timeout)

	try {
		const response = await fetch(url, { ...options, signal })
		clearTimeout(timeoutScheduler)
		return response
	} catch (error) {
		clearTimeout(timeoutScheduler)
		throw error
	}
}

export async function fetcher<Data, Variables>([query, variables, endpointName, offset]: [
	TypedDocumentString<Data, Variables>,
	Variables,
	EndpointNames,
	number,
]) {
	const startTime = formatDateToISO(addMinutesToDate(new Date(getServerNow()), offset))
	const mergedVariables = { ...variables, startTime }

	return fetchWithTimeout(GRAPHQL_ENDPOINTS[endpointName], {
		headers: {
			'Content-Type': 'application/json',
			'ET-Client-Name': CLIENT_NAME,
		},
		body: JSON.stringify({ query, variables: mergedVariables }),
		method: 'POST',
	})
		.then((res) => {
			return res.json()
		})
		.then((res) => {
			return res.data as Data
		})
}

type FetchQueryOptions = {
	endpoint: EndpointNames
	offset?: number
}

export async function fetchQuery<Data, Variables>(
	query: TypedDocumentString<Data, Variables>,
	variables: Variables,
	options?: Partial<FetchQueryOptions>,
) {
	const mergedOptions: FetchQueryOptions = {
		endpoint: 'journey-planner',
		...options,
	}
	return fetcher([query, variables, mergedOptions.endpoint, mergedOptions.offset ?? 0])
}

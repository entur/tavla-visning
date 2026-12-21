import { useBoardContext } from '@/Board/context'
import { getDeviationType, removeStopPlaceSituations } from '@/Board/scenarios/Board/utils'
import { DeviationIcon } from '@/Board/scenarios/Table/components/DeviationIcon'
import { Time } from '@/Board/scenarios/Table/components/Time/Time'
import { TravelTag } from '@/Shared/components/TravelTag'
import { getAirPublicCode } from '@/Shared/utils/publicCode'
import { getPlatformLabel } from '@/Shared/utils/translations'
import { isNotNullOrUndefined } from '@/Shared/utils/typeguards'
import type { TDepartureFragment, TSituationFragment } from '@/types/graphql-operations'

function ExpandedNextDeparture({
	departure,
	stopPlaceSituations,
	currentVisibleSituationId,
	numberOfVisibleSituations,
	showPlatform = false,
}: {
	departure: TDepartureFragment
	stopPlaceSituations?: TSituationFragment[]
	currentVisibleSituationId?: string
	numberOfVisibleSituations?: number
	showPlatform?: boolean
}) {
	const { isArrivals, language, tileCount } = useBoardContext()

	const situations = removeStopPlaceSituations(departure.situations, stopPlaceSituations)
	const deviationType = getDeviationType(departure.cancellation, situations)

	const isHighlighted =
		numberOfVisibleSituations && numberOfVisibleSituations > 0
			? departure.situations.some((s) => s.id === currentVisibleSituationId)
			: true

	const transportMode = departure.serviceJourney.transportMode ?? 'unknown'
	const transportSubmode = departure.serviceJourney.transportSubmode ?? undefined
	const publicCode =
		transportMode === 'air'
			? (getAirPublicCode(departure.serviceJourney.id ?? '') ?? '')
			: (departure.serviceJourney.line.publicCode ?? '')

	const showPlatformCode = showPlatform ? departure.quay?.publicCode : undefined
	const platformTransportMode =
		transportMode === 'bus' && transportSubmode === 'railReplacementBus' ? 'rail' : transportMode
	const platformLabel = getPlatformLabel([platformTransportMode], language)

	const destination = departure.destinationDisplay?.frontText ?? ''
	const via = departure.destinationDisplay?.via?.filter(isNotNullOrUndefined).join(', ') ?? ''

	const expectedTime = isArrivals ? departure.expectedArrivalTime : departure.expectedDepartureTime
	const aimedTime = isArrivals ? departure.aimedArrivalTime : departure.aimedDepartureTime

	return (
		<div
			className={`flex min-h-[33%] flex-col justify-center pb-em-1 ${tileCount > 2 ? 'text-em-xl' : 'text-em-xl2'}`}
		>
			<div className="flex items-center">
				{deviationType !== 'no-deviation' && (
					<div className="shrink-0 mr-em-0.5">
						<DeviationIcon deviationType={deviationType} isHighlighted={isHighlighted} />
					</div>
				)}
				<div className="shrink-0 mr-em-0.5">
					<TravelTag
						transportMode={transportMode}
						transportSubmode={transportSubmode}
						publicCode={publicCode}
						cancelled={departure.cancellation}
						language={language}
					/>
				</div>
				<div className="min-w-0 flex-1 line-clamp-2 overflow-ellipsis break-words text-em-xl3 lg:text-em-xl4 leading-tight">
					{via ? `${destination} via ${via}` : destination}
				</div>
				{showPlatformCode && (
					<div className="ml-em-1 flex shrink-0 flex-col items-center">
						<div className="flex h-0 items-end text-em-sm leading-em-base">{platformLabel}</div>
						<div className="text-em-xl lg:text-em-xl2 leading-em-base">{showPlatformCode}</div>
					</div>
				)}
				<div className="shrink-0 ml-em-1 whitespace-nowrap text-right">
					<Time
						expectedTime={expectedTime}
						aimedTime={aimedTime}
						cancelled={departure.cancellation}
						isArrivalBoard={isArrivals}
						language={language}
						size="large"
					/>
				</div>
			</div>
		</div>
	)
}

export { ExpandedNextDeparture }

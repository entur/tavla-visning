import { TransportIcon } from '@components/TransportIcon'
import type { BoardLanguage } from '@/Shared/types/db-types/boards'
import { getColumnLabel } from '@/Shared/utils/translations'
import type { TTransportMode, TTransportSubmode } from '@/types/graphql-schema'

type ColorMode = TTransportMode | 'regional-bus'

const transportModeNames: Record<BoardLanguage, Record<TTransportMode, string>> = {
	nb: {
		air: 'Fly',
		bus: 'Buss',
		cableway: 'Taubane',
		water: 'Båt',
		funicular: 'Kabelbane',
		lift: 'Heis',
		rail: 'Tog',
		metro: 'T-bane',
		tram: 'Trikk',
		trolleybus: 'Trolley-buss',
		monorail: 'Énskinnebane',
		coach: 'Langdistansebuss',
		taxi: 'Taxi',
		carpool: 'Samkjøring',
		snowAndIce: 'Beltekjøretøy',
		unknown: 'Ukjent',
	},
	en: {
		air: 'Plane',
		bus: 'Bus',
		cableway: 'Cable car',
		water: 'Boat',
		funicular: 'Funicular',
		lift: 'Lift',
		rail: 'Train',
		metro: 'Metro',
		tram: 'Tram',
		trolleybus: 'Trolleybus',
		monorail: 'Monorail',
		coach: 'Coach',
		taxi: 'Taxi',
		carpool: 'Carpool',
		snowAndIce: 'Snow vehicle',
		unknown: 'Unknown',
	},
}

function getColorMode(
	transportMode: TTransportMode,
	transportSubmode?: TTransportSubmode,
): ColorMode {
	if (transportSubmode?.startsWith('airport')) {
		return 'air'
	} else if (transportSubmode === 'railReplacementBus') {
		return 'rail'
	} else if (transportSubmode === 'regionalBus') {
		return 'regional-bus'
	}
	return transportMode
}

function TravelTag({
	transportMode,
	publicCode,
	transportSubmode,
	cancelled,
	language,
}: {
	transportMode: TTransportMode
	publicCode: string
	transportSubmode?: TTransportSubmode
	cancelled?: boolean
	language: BoardLanguage
}) {
	const colorMode = getColorMode(transportMode, transportSubmode)

	const travelTagBackround = `bg-${colorMode}${
		cancelled && transportMode !== 'unknown' ? '-transparent' : ''
	}`
	const iconPublicCodeColor =
		cancelled && transportMode !== 'unknown' ? `text-${colorMode}` : 'text-background'

	return (
		<div
			role="img"
			aria-label={`${transportModeNames[language][transportMode]} - ${getColumnLabel('line', language).toLowerCase()} ${publicCode}`}
			className={`flex items-center justify-between rounded-sm pl-em-0.5 ${travelTagBackround}`}
		>
			<TransportIcon
				className={`h-em-2 w-em-2 ${iconPublicCodeColor}`}
				transportMode={transportMode}
				transportSubmode={transportSubmode}
			/>
			<div
				className={`flex whitespace-nowrap h-full w-full flex-row items-center justify-center font-semibold ${iconPublicCodeColor} leading-em-base`}
			>
				{publicCode}
			</div>
		</div>
	)
}

export { TravelTag }

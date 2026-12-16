import { TitleSituation } from '@board/scenarios/Table/components/Situation'
import { useCycler } from '@board/scenarios/Table/useCycler'
import { getServerNow } from '@/Shared/utils/serverTime'
import type { TSituationFragment } from '@/types/graphql-operations'

const timerInMilliseconds = 10000

function filterValidSituations(situations?: TSituationFragment[]): TSituationFragment[] {
	if (!situations) return []
	const now = getServerNow()
	return situations.filter((s) => {
		const endTime = s.validityPeriod?.endTime
		return !endTime || new Date(endTime).getTime() > now
	})
}

function StopPlaceQuayDeviation({ situations }: { situations?: TSituationFragment[] }) {
	const validSituations = filterValidSituations(situations)
	const index = useCycler(validSituations, timerInMilliseconds)
	const numberOfSituations = validSituations.length

	if (numberOfSituations === 0) return null
	return <TitleSituation situation={validSituations[index % numberOfSituations]} />
}

function CombinedTileDeviation({ situations }: { situations?: TSituationFragment[] }) {
	const validSituations = filterValidSituations(situations)
	const index = useCycler(validSituations, timerInMilliseconds)
	const numberOfSituations = validSituations.length

	if (numberOfSituations === 0) return null

	return (
		<div className="mt-[0.5em] min-h-[1.5em] pb-[1em]">
			<TitleSituation situation={validSituations[index % numberOfSituations]} />
		</div>
	)
}

export { CombinedTileDeviation, StopPlaceQuayDeviation }

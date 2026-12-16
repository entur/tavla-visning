import { TableCell } from '@board/scenarios/Table/components/TableCell'
import { TableColumn } from '@board/scenarios/Table/components/TableColumn'
import { DeparturesContext } from '@board/scenarios/Table/contexts'
import { nanoid } from 'nanoid'
import { useBoardContext } from '@/Board/context'
import { useNonNullContext } from '@/Shared/hooks/useNonNullContext'
import { getColumnLabel } from '@/Shared/utils/translations'
import { FormattedTime } from './components/FormattedTime'

function AimedTime() {
	const departures = useNonNullContext(DeparturesContext)
	const { language } = useBoardContext()

	const time = departures.map((departure) => ({
		aimedDepartureTime: departure.aimedDepartureTime,
		key: nanoid(),
	}))

	return (
		<TableColumn title={getColumnLabel('planned', language)}>
			{time.map((t) => (
				<TableCell key={t.key}>
					<FormattedTime time={t.aimedDepartureTime} />
				</TableCell>
			))}
		</TableColumn>
	)
}

export { AimedTime }

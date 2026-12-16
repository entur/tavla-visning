import { DeparturesContext } from '@board/scenarios/Table/contexts'
import { nanoid } from 'nanoid'
import { useBoardContext } from '@/Board/context'
import type { CustomName, TDepartureWithTileUuid } from '@/Board/hooks/useTileData'
import { useNonNullContext } from '@/Shared/hooks/useNonNullContext'
import { getColumnLabel } from '@/Shared/utils/translations'
import { isNotNullOrUndefined } from '@/Shared/utils/typeguards'
import { TableCell } from './TableCell'
import { TableColumn } from './TableColumn'

function Destination() {
	const departures = useNonNullContext(DeparturesContext)
	const { language } = useBoardContext()

	const destinations = departures.map((departure) => ({
		destination: departure.destinationDisplay?.frontText ?? '',
		via: departure.destinationDisplay?.via?.filter(isNotNullOrUndefined).join(', ') ?? '',
		key: nanoid(),
	}))
	return (
		<div className="grow overflow-hidden">
			<TableColumn title={getColumnLabel('destination', language)}>
				{destinations.map((destination) => (
					<TableCell key={destination.key} className="flex align-middle">
						<div className="line-clamp-1 overflow-ellipsis hyphens-auto text-em-xl2 leading-em-base">
							{destination.via
								? `${destination.destination} via ${destination.via}`
								: destination.destination}
						</div>
					</TableCell>
				))}
			</TableColumn>
		</div>
	)
}

function Name({ customNames }: { customNames?: CustomName[] }) {
	const departures = useNonNullContext(DeparturesContext)
	const { language } = useBoardContext()

	return (
		<div className="grow overflow-hidden">
			<TableColumn title={getColumnLabel('stopPlace', language)}>
				{departures.map((departure) => {
					const tileUuid = (departure as TDepartureWithTileUuid).tileUuid
					const customName = customNames?.find((cn) => cn.uuid === tileUuid)?.customName

					return (
						<TableCell key={nanoid()}>
							<div className="line-clamp-2 justify-items-end overflow-ellipsis hyphens-auto text-em-base/em-base">
								{customName ?? departure.quay?.name}
							</div>
						</TableCell>
					)
				})}
			</TableColumn>
		</div>
	)
}

export { Destination, Name }

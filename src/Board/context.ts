import { createContext, useContext } from 'react'
import type { BoardLanguage } from '@/Shared/types/db-types/boards'

type BoardContextValue = {
	boardId: string | undefined
	isArrivals: boolean
	language: BoardLanguage
}

const BoardContext = createContext<BoardContextValue>({
	boardId: undefined,
	isArrivals: false,
	language: 'nb',
})

export function useBoardContext(): BoardContextValue {
	return useContext(BoardContext)
}

export { BoardContext }

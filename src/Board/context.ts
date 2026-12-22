import { createContext, useContext } from 'react'
import type { BoardLanguage } from '@/Shared/types/db-types/boards'

type BoardContextValue = {
	boardId: string | undefined
	isArrivals: boolean
	language: BoardLanguage
	tileCount: number
}

const BoardContext = createContext<BoardContextValue>({
	boardId: undefined,
	isArrivals: false,
	language: 'nb',
	tileCount: 1,
})

export function useBoardContext(): BoardContextValue {
	return useContext(BoardContext)
}

export { BoardContext }

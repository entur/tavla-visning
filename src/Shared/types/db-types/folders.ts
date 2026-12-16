import type { BoardId } from '@/Shared/types/db-types/boards'
import type { UserId } from '@/Shared/types/db-types/users'

export type FolderDB = {
	id?: FolderId
	name?: string
	owners?: UserId[]
	boards?: BoardId[]
	logo?: FolderLogo
}

export type FolderLogo = string
export type FolderId = string

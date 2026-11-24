import { useLiveQuery } from 'dexie-react-hooks'
import { entryRepository } from '../../storage/repository'

export function useCategories() {
  return useLiveQuery(() => entryRepository.categories().catch(() => null))
}

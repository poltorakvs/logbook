import { newEntryId, saveEntryDraft, type EntryDraft } from '../core/entries.ts'
import { openDatabase } from './database.ts'
import { sampleEntries } from './sampleEntries.ts'

export function createEntryRepository(db: ReturnType<typeof openDatabase>) {
  let initialization: Promise<unknown> | undefined
  function initialize() {
    initialization ??= db.transaction('rw', db.entries, db.metadata, async () => {
      if (await db.metadata.get('sample-entries-initialized')) return
      if (await db.entries.count() === 0) await db.entries.bulkAdd(sampleEntries(new Date()))
      await db.metadata.add({ key: 'sample-entries-initialized' })
    }).catch((error: unknown) => {
      initialization = undefined
      throw error
    })
    return initialization
  }

  return {
    initialize,
    list: () => db.entries.orderBy('date').toArray(),
    async save(draft: EntryDraft, id?: string) {
      return db.transaction('rw', db.entries, async () => {
        const existing = id ? await db.entries.get(id) : undefined
        if (id && !existing) throw new Error('This entry no longer exists.')
        const entry = saveEntryDraft(draft, existing)
        await db.entries.put(entry)
        return entry
      })
    },
    async duplicate(id: string) {
      return db.transaction('rw', db.entries, async () => {
        const source = await db.entries.get(id)
        if (!source) throw new Error('This entry no longer exists.')
        const now = Date.now()
        const copy = { ...source, id: newEntryId(), createdAt: now, updatedAt: now }
        await db.entries.add(copy)
        return copy
      })
    },
    async remove(id: string) {
      await db.entries.delete(id)
    },
  }
}

export const entryRepository = createEntryRepository(openDatabase('logbook'))

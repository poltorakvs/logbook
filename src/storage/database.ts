import Dexie, { type EntityTable } from 'dexie'
import type { Entry } from '../core/entries.ts'

import type { Shortcut } from '../core/quickActions.ts'

export function openDatabase(name: string) {
  const db = new Dexie(name) as Dexie & {
    entries: EntityTable<Entry, 'id'>
    shortcuts: EntityTable<Shortcut, 'id'>
    metadata: EntityTable<{ key: string }, 'key'>
  }
  db.version(1).stores({
    entries: 'id, date, categoryId',
    metadata: 'key',
  })
  db.version(2).stores({ shortcuts: 'id' })
  return db
}

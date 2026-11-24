import Dexie, { type EntityTable } from 'dexie'
import type { Entry } from '../core/entries.ts'

import type { Shortcut } from '../core/quickActions.ts'

import type { Category } from '../components/calendar/categories.ts'

export function openDatabase(name: string) {
  const db = new Dexie(name) as Dexie & {
    entries: EntityTable<Entry, 'id'>
    categories: EntityTable<Category, 'id'>
    shortcuts: EntityTable<Shortcut, 'id'>
    metadata: EntityTable<{ key: string }, 'key'>
  }
  db.version(1).stores({
    entries: 'id, date, categoryId',
    metadata: 'key',
  })
  db.version(2).stores({ shortcuts: 'id' })
  db.version(3).stores({ categories: 'id' })
  return db
}

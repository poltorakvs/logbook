import Dexie, { type EntityTable } from 'dexie'
import type { Entry } from '../core/entries.ts'
import type { ActiveTimer } from '../core/timer.ts'

import type { Shortcut } from '../core/quickActions.ts'
import type { PendingSleep } from '../core/sleep.ts'

import type { Category } from '../components/calendar/categories.ts'

export function openDatabase(name: string) {
  const db = new Dexie(name) as Dexie & {
    entries: EntityTable<Entry, 'id'>
    categories: EntityTable<Category, 'id'>
    shortcuts: EntityTable<Shortcut, 'id'>
    activeTimers: EntityTable<ActiveTimer, 'id'>
    pendingSleep: EntityTable<PendingSleep, 'id'>
    metadata: EntityTable<{ key: string }, 'key'>
  }
  db.version(1).stores({
    entries: 'id, date, categoryId',
    metadata: 'key',
  })
  db.version(2).stores({ shortcuts: 'id' })
  db.version(3).stores({ categories: 'id' })
  db.version(4).stores({ timers: 'key' })
  db.version(5).stores({ activeTimers: 'id, startedAt' }).upgrade(async (transaction) => {
    const legacy = await transaction.table<ActiveTimer & { key?: string }>('timers').get('active')
    if (!legacy) return
    delete legacy.key
    await transaction.table<ActiveTimer>('activeTimers').add(legacy)
  })
  db.version(6).stores({ timers: null })
  db.version(7).stores({ pendingSleep: 'id' })
  return db
}

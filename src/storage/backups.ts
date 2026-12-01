import { categoryRecords, type Category } from '../components/calendar/categories.ts'
import { backupVersion, validateBackup, type Backup, type BackupPreferences, type ImportMode } from '../core/backup.ts'
import type { openDatabase } from './database.ts'

function checkCategoryTree(saved: Category[]) {
  const parents = new Map(categoryRecords(saved).map(({ id, parentId }) => [id, parentId]))
  const visited = new Set<string>()
  for (const start of parents.keys()) {
    const path = new Set<string>()
    let id: string | null = start
    while (id !== null && !visited.has(id)) {
      if (path.has(id)) throw new Error('The imported category hierarchy would contain a cycle.')
      path.add(id)
      const parent = parents.get(id)
      if (parent === undefined) throw new Error('A category in the backup has a missing parent.')
      id = parent
    }
    for (const item of path) visited.add(item)
  }
}

export function createBackupRepository(db: ReturnType<typeof openDatabase>) {
  const tables = [db.entries, db.categories, db.shortcuts, db.activeTimers, db.pendingSleep, db.metadata]

  async function read() {
    const [entries, categories, shortcuts, activeTimers, pendingSleep] = await Promise.all([
      db.entries.toArray(), db.categories.toArray(), db.shortcuts.toArray(), db.activeTimers.toArray(), db.pendingSleep.toArray(),
    ])
    return { entries, categories, shortcuts, activeTimers, pendingSleep }
  }

  return {
    exportBackup(preferences: BackupPreferences = {}, now = new Date()): Promise<Backup> {
      return db.transaction('r', tables, async () => validateBackup({
        ...(await read()), format: 'logbook', version: backupVersion, exportedAt: now.toISOString(), preferences,
      }))
    },
    async importBackup(input: unknown, mode: ImportMode) {
      if (mode !== 'merge' && mode !== 'replace') throw new Error('Choose merge or replace.')
      const incoming = validateBackup(input)
      checkCategoryTree(incoming.categories)
      return db.transaction('rw', tables, async () => {
        const current = mode === 'merge' ? await read() : undefined
        const entryIds = new Set(current?.entries.map(({ id }) => id))
        const timerIds = new Set(current?.activeTimers.map(({ id }) => id))
        const timerShortcuts = new Set(current?.activeTimers.flatMap(({ shortcutId }) => shortcutId ? [shortcutId] : []))
        const categoryIds = new Set(current?.categories.map(({ id }) => id))
        const shortcutIds = new Set(current?.shortcuts.map(({ id }) => id))
        const pendingIds = new Set(current?.pendingSleep.map(({ id }) => id))
        const entries = incoming.entries.filter(({ id }) => !entryIds.has(id) && !timerIds.has(id))
        const categories = incoming.categories.filter(({ id }) => !categoryIds.has(id))
        const shortcuts = incoming.shortcuts.filter(({ id }) => !shortcutIds.has(id))
        const activeTimers = incoming.activeTimers.filter(({ id, shortcutId }) => {
          if (entryIds.has(id) || timerIds.has(id) || (shortcutId && timerShortcuts.has(shortcutId))) return false
          if (shortcutId) timerShortcuts.add(shortcutId)
          return true
        })
        const pendingSleep = incoming.pendingSleep.filter(({ id }) => !pendingIds.has(id))
        checkCategoryTree([...(current?.categories ?? []), ...categories])
        if (mode === 'replace') {
          await Promise.all([db.entries.clear(), db.categories.clear(), db.shortcuts.clear(), db.activeTimers.clear(),
            db.pendingSleep.clear(), db.metadata.clear()])
        }
        await Promise.all([
          db.entries.bulkAdd(entries), db.categories.bulkAdd(categories), db.shortcuts.bulkAdd(shortcuts),
          db.activeTimers.bulkAdd(activeTimers), db.pendingSleep.bulkAdd(pendingSleep),
          db.metadata.put({ key: 'sample-entries-initialized' }),
        ])
        const saved = entries.length + categories.length + shortcuts.length + activeTimers.length + pendingSleep.length
        const total = incoming.entries.length + incoming.categories.length + incoming.shortcuts.length +
          incoming.activeTimers.length + incoming.pendingSleep.length
        return { saved, skipped: total - saved }
      })
    },
  }
}

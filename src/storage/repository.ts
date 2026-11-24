import { newEntryId, saveEntryDraft, type EntryDraft } from '../core/entries.ts'
import { format } from 'date-fns'
import { quickActions, type ActionInput, type Shortcut } from '../core/quickActions.ts'
import { categoryOptions, categoryRecords, type Category } from '../components/calendar/categories.ts'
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
    categories: async () => categoryOptions(categoryRecords(await db.categories.toArray())),
    async saveCategory(category: Category) {
      await db.transaction('rw', db.categories, async () => {
        const categories = categoryRecords(await db.categories.toArray())
        const records = categoryOptions(categories)
        const parent = records.find(({ id }) => id === category.parentId)
        if (!category.name.trim()) throw new Error('Enter a category name.')
        if (!/^#[\da-f]{6}$/i.test(category.color)) throw new Error('Choose a valid color.')
        if (category.parentId && (!parent || parent.lineage.includes(category.id) || parent.id === category.id)) {
          throw new Error('Choose a parent outside this category’s branch.')
        }
        const existing = categories.find(({ id }) => id === category.id)
        const siblings = records.filter(({ parentId }) => parentId === category.parentId)
        if (!existing || existing.parentId !== category.parentId) {
          const siblingsById = new Map(categories.map((item) => [item.id, item]))
          await db.categories.bulkPut(siblings.map(({ id }, order) => ({ ...siblingsById.get(id)!, order })))
          await db.categories.put({ ...category, name: category.name.trim(), order: siblings.length })
        } else {
          await db.categories.put({ ...category, name: category.name.trim(), order: existing.order })
        }
      })
    },
    async moveCategory(id: string, direction: -1 | 1) {
      await db.transaction('rw', db.categories, async () => {
        const categories = categoryRecords(await db.categories.toArray())
        const byId = new Map(categories.map((item) => [item.id, item]))
        const item = byId.get(id)
        if (!item) return
        const siblings = categoryOptions(categories).filter(({ parentId }) => parentId === item.parentId)
        const index = siblings.findIndex((sibling) => sibling.id === id)
        const next = index + direction
        if (index < 0 || !siblings[next]) return
        const [moved] = siblings.splice(index, 1)
        siblings.splice(next, 0, moved)
        await db.categories.bulkPut(siblings.map((sibling, order) => ({ ...byId.get(sibling.id)!, order })))
      })
    },
    shortcuts: () => db.shortcuts.toArray(),
    async saveShortcut(shortcut: Shortcut) {
      await db.shortcuts.put(shortcut)
    },
    async reorderShortcuts(firstId: string, secondId: string) {
      await db.transaction('rw', db.shortcuts, async () => {
        const [first, second] = await db.shortcuts.bulkGet([firstId, secondId])
        if (first && second) {
          await db.shortcuts.bulkPut([{ ...first, order: second.order }, { ...second, order: first.order }])
        }
      })
    },
    async removeShortcut(id: string) {
      await db.shortcuts.delete(id)
    },
    async logShortcut(shortcut: Shortcut, input: ActionInput, now = new Date()) {
      const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
      if (!action) throw new Error('This action is unavailable.')
      const entry = saveEntryDraft({
        categoryId: shortcut.categoryId,
        title: shortcut.name,
        date: format(now, 'yyyy-MM-dd'),
        notes: '',
        values: action.values(shortcut, input),
        units: shortcut.unit ? { [shortcut.fieldId]: shortcut.unit } : undefined,
      }, undefined, now)
      await db.entries.add(entry)
      return entry
    },
    initialize,
    list: () => db.entries.orderBy('date').toArray(),
    async save(draft: EntryDraft, id?: string, observationTime?: string) {
      return db.transaction('rw', db.entries, async () => {
        const existing = id ? await db.entries.get(id) : undefined
        if (id && !existing) throw new Error('This entry no longer exists.')
        const entry = saveEntryDraft(draft, existing, new Date(), observationTime)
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

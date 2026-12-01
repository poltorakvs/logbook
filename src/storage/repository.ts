import { newEntryId, saveEntryDraft, type EntryDraft } from '../core/entries.ts'
import { fieldTypes, fieldUnit, validateFieldValue, type CustomField } from '../core/fields.ts'
import { activityType } from '../core/activity.ts'
import type { FieldValue } from '../core/entries.ts'
import { changeTimer, startTimer, timerEntry, type TimerChange, type TimerDetails } from '../core/timer.ts'
import { format } from 'date-fns'
import { quickActions, type ActionInput, type Shortcut } from '../core/quickActions.ts'
import { categoryOptions, categoryRecords, type Category } from '../components/calendar/categories.ts'
import { openDatabase } from './database.ts'
import { sampleEntries } from './sampleEntries.ts'
import { createBackupRepository } from './backups.ts'
import { ratingValues, standardRating, validateRating, type RatingScale } from '../core/ratings.ts'
import { captureSleepMoment, validateSleep, type SleepRecord } from '../core/sleep.ts'

function ratingSnapshots(fields: CustomField[], values: Record<string, FieldValue>,
  existing?: { values?: Record<string, FieldValue>; ratingScales?: Record<string, RatingScale> }) {
  const snapshots = new Map<string, RatingScale>(Object.entries(existing?.ratingScales ?? {}))
  for (const id of snapshots.keys()) {
    if (!Object.hasOwn(values, id) || values[id] !== existing?.values?.[id]) snapshots.delete(id)
  }
  for (const field of fields) {
    if (field.type === 'rating' && Object.hasOwn(values, field.id) && typeof values[field.id] === 'number' &&
      !snapshots.has(field.id)) snapshots.set(field.id, field.rating ?? standardRating)
  }
  return snapshots.size ? Object.fromEntries(snapshots) : undefined
}

function applyRatingDefaults(fields: CustomField[], values: Record<string, FieldValue>) {
  for (const field of fields) {
    if (field.type === 'rating' && field.rating?.defaultValue !== undefined && !Object.hasOwn(values, field.id)) {
      Object.defineProperty(values, field.id, { value: field.rating.defaultValue, enumerable: true, writable: true })
    }
  }
}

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

  async function activeTimer(id: string) {
    const timer = await db.activeTimers.get(id)
    if (!timer) throw new Error('This session is no longer active.')
    return timer
  }

  return {
    ...createBackupRepository(db),
    pendingSleep: () => db.pendingSleep.toArray(),
    async startSleep(categoryId: string, now = new Date()) {
      return db.transaction('rw', db.pendingSleep, db.categories, async () => {
        const category = categoryRecords(await db.categories.toArray()).find(({ id }) => id === categoryId)
        if (!category) throw new Error('Choose a category.')
        const existing = await db.pendingSleep.get(categoryId)
        if (existing) return existing
        const pending = { id: categoryId, categoryId, bed: captureSleepMoment(now) }
        await db.pendingSleep.add(pending)
        return pending
      })
    },
    async discardSleep(categoryId: string) {
      await db.pendingSleep.delete(categoryId)
    },
    async saveSleep(categoryId: string, record: SleepRecord | undefined, ratings: Record<string, FieldValue>,
      notes: string, options: { entryId?: string; finishPending?: boolean; now?: Date } = {}) {
      return db.transaction('rw', db.entries, db.pendingSleep, db.categories, async () => {
        const now = options.now ?? new Date()
        const category = categoryRecords(await db.categories.toArray()).find(({ id }) => id === categoryId)
        if (!category) throw new Error('Choose a category.')
        const previous = options.entryId ? await db.entries.get(options.entryId) : undefined
        if (options.entryId && (!previous?.sleep || previous.categoryId !== categoryId)) {
          throw new Error('This sleep entry no longer exists.')
        }
        const pending = options.finishPending ? await db.pendingSleep.get(categoryId) : undefined
        if (options.finishPending && !pending) throw new Error('There is no incomplete sleep session.')
        const sleep = record ?? (pending && { bed: pending.bed, wake: captureSleepMoment(now), awake: [], nap: false })
        if (!sleep) throw new Error('Enter bedtime and wake time.')
        if (pending && pending.bed.at > sleep.wake.at) throw new Error('Wake time must follow the pending bedtime.')
        validateSleep(sleep)
        const fields = (category.fields ?? []).filter(({ type }) => type === 'rating')
        const values = { ...previous?.values }
        for (const field of fields) {
          const value = Object.hasOwn(ratings, field.id) ? ratings[field.id] : undefined
          if (value === undefined) delete values[field.id]
          else if (previous?.values[field.id] !== value) {
            validateFieldValue(field, value)
            Object.defineProperty(values, field.id, { value, enumerable: true, writable: true, configurable: true })
          }
        }
        const entry = {
          ...saveEntryDraft({ categoryId, title: previous?.title ?? (sleep.nap ? 'Nap' : category.name),
            date: sleep.bed.local.slice(0, 10), notes, values, startedAt: sleep.bed.at, endedAt: sleep.wake.at }, previous, now),
          activityType: 'sleep', timestamp: sleep.bed.at, sleep, ratingScales: ratingSnapshots(fields, values, previous),
        }
        await db.entries.put(entry)
        if (pending) await db.pendingSleep.delete(categoryId)
        return entry
      })
    },
    activeTimers: () => db.activeTimers.orderBy('startedAt').toArray(),
    async startTimer(categoryId: string, details: TimerDetails, now = Date.now()) {
      return db.transaction('rw', db.activeTimers, db.categories, async () => {
        if (details.shortcutId) {
          const existing = await db.activeTimers.filter(({ shortcutId }) => shortcutId === details.shortcutId).first()
          if (existing) return existing
        }
        const category = categoryRecords(await db.categories.toArray()).find(({ id }) => id === categoryId)
        if (!category) throw new Error('Choose a category.')
        const timer = startTimer(categoryId, details, now)
        await db.activeTimers.add(timer)
        return timer
      })
    },
    async changeTimer(id: string, change: TimerChange, now = Date.now()) {
      return db.transaction('rw', db.activeTimers, async () => {
        const timer = changeTimer(await activeTimer(id), change, now)
        await db.activeTimers.put(timer)
        return timer
      })
    },
    async discardTimer(id: string) {
      await db.transaction('rw', db.activeTimers, async () => {
        await activeTimer(id)
        await db.activeTimers.delete(id)
      })
    },
    async updateActiveTimerFields(id: string, updates: Record<string, FieldValue>, notes: string) {
      await db.transaction('rw', db.activeTimers, db.categories, async () => {
        const timer = await activeTimer(id)
        const category = await db.categories.get(timer.categoryId)
        const fields = category?.fields ?? []
        const values: Record<string, FieldValue> = Object.create(null)
        for (const field of fields) {
          if (!Object.hasOwn(updates, field.id)) continue
          const value = updates[field.id]
          if (value !== timer.values?.[field.id]) validateFieldValue(field, value)
          values[field.id] = value
        }
        await db.activeTimers.put({ ...timer, notes, values: { ...values }, ratingScales: ratingSnapshots(fields, values, timer) })
      })
    },
    async editFinishedTimer(id: string, details: TimerDetails) {
      await db.transaction('rw', db.entries, db.categories, async () => {
        const entry = await db.entries.get(id)
        if (!entry || activityType(entry) !== 'timer') throw new Error('This timer entry no longer exists.')
        const category = categoryRecords(await db.categories.toArray()).find(({ id }) => id === entry.categoryId)
        await db.entries.put({
          ...entry, title: details.title.trim() || category?.name || 'Timed session',
          notes: details.notes, updatedAt: Date.now(),
        })
      })
    },
    async finishTimer(id: string, values: Record<string, FieldValue>, durationSeconds?: number, now = Date.now(), immediate = false) {
      return db.transaction('rw', db.activeTimers, db.entries, db.categories, async () => {
        const stored = await activeTimer(id)
        const timer = immediate ? changeTimer(stored, { type: 'pause' }, now) : stored
        const category = categoryRecords(await db.categories.toArray()).find(({ id }) => id === timer.categoryId)
        const checkedValues: Record<string, FieldValue> = Object.create(null)
        const units: Record<string, string> = Object.create(null)
        if (immediate) values = Object.assign(Object.create(null), timer.values, values)
        if (immediate) applyRatingDefaults(category?.fields ?? [], values)
        for (const field of category?.fields ?? []) {
          const value = Object.hasOwn(values, field.id) ? values[field.id] : undefined
          if (value === undefined || !Object.hasOwn(timer.ratingScales ?? {}, field.id) || value !== timer.values?.[field.id]) {
            validateFieldValue(field, value)
          }
          if (value === undefined) continue
          checkedValues[field.id] = value
          const unit = fieldUnit(field)
          if (unit) units[field.id] = unit
        }
        const entry = {
          ...timerEntry(timer, category?.name ?? 'Timed session', checkedValues, units, now, durationSeconds),
          ratingScales: ratingSnapshots(category?.fields ?? [], checkedValues, timer),
        }
        await db.entries.add(entry)
        await db.activeTimers.delete(id)
        return entry
      })
    },
    categories: async () => categoryOptions(categoryRecords(await db.categories.toArray())),
    async saveCategory(category: Category) {
      await db.transaction('rw', db.categories, db.entries, async () => {
        const categories = categoryRecords(await db.categories.toArray())
        const records = categoryOptions(categories)
        const parent = records.find(({ id }) => id === category.parentId)
        if (!category.name.trim()) throw new Error('Enter a category name.')
        if (!/^#[\da-f]{6}$/i.test(category.color)) throw new Error('Choose a valid color.')
        if (category.parentId && (!parent || parent.lineage.includes(category.id) || parent.id === category.id)) {
          throw new Error('Choose a parent outside this category’s branch.')
        }
        const fields = category.fields ?? []
        if (new Set(fields.map(({ id }) => id)).size !== fields.length ||
          fields.some((field) => !field.id || field.id === 'duration-minutes' || !field.name.trim() ||
            !Object.hasOwn(fieldTypes, field.type) || (field.type === 'selection' && !field.options?.length))) {
          throw new Error('Give each field a name and add choices for selection fields.')
        }
        for (const field of fields) if (field.type === 'rating' && field.rating) validateRating(field.rating)
        category = { ...category, fields: fields.map((field) => ({ ...field, name: field.name.trim() })) }
        const existing = categories.find(({ id }) => id === category.id)
        const changedRatings = (existing?.fields ?? []).filter((field) => {
          if (field.type !== 'rating') return false
          const next = fields.find(({ id }) => id === field.id)
          return next?.type !== 'rating' ||
            JSON.stringify(field.rating ?? standardRating) !== JSON.stringify(next.rating ?? standardRating)
        })
        if (changedRatings.length) {
          await db.entries.where('categoryId').equals(category.id).modify((entry) => {
            const snapshots = ratingSnapshots(changedRatings, entry.values, entry)
            if (snapshots) entry.ratingScales = snapshots
          })
        }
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
    async logShortcut(shortcut: Shortcut, input: ActionInput, now = new Date(), formValues?: Record<string, FieldValue>, notes = '') {
      return db.transaction('rw', db.entries, db.categories, async () => {
        const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
        if (!action || action.control === 'timer' || action.control === 'sleep') throw new Error('This action is unavailable.')
        const category = await db.categories.get(shortcut.categoryId)
        const fields = category?.fields ?? []
        const scale = action.control === 'scale' ? fields.find(({ id, type }) => id === shortcut.fieldId && type === 'rating')?.rating : undefined
        const configured = scale ? { ...shortcut, amounts: ratingValues(scale) } : shortcut
        const values: Record<string, FieldValue> = Object.assign(Object.create(null), action.values(configured, input))
        const units: Record<string, string> = Object.create(null)
        if (action.control === 'form') {
          for (const field of fields) {
            if (formValues && Object.hasOwn(formValues, field.id)) values[field.id] = formValues[field.id]
          }
        } else {
          applyRatingDefaults(fields, values)
          units[shortcut.fieldId] = shortcut.unit
        }
        for (const field of fields) {
          const value = values[field.id]
          if (action.control === 'form' || field.id === shortcut.fieldId || value !== undefined) validateFieldValue(field, value)
          if (value !== undefined) units[field.id] = fieldUnit(field) ?? ''
        }
        const draft = saveEntryDraft({
          categoryId: shortcut.categoryId, title: shortcut.name, date: format(now, 'yyyy-MM-dd'),
          notes, values: { ...values }, units: { ...units },
        }, undefined, now)
        const entry = {
          ...draft, activityType: action.control === 'form' ? 'entry' : shortcut.actionId,
          activityFieldId: shortcut.fieldId || undefined, ratingScales: ratingSnapshots(fields, values),
        }
        await db.entries.add(entry)
        return entry
      })
    },
    initialize,
    list: () => db.entries.orderBy('date').toArray(),
    async updateEntryDetails(id: string, fieldIds: string[], updates: Record<string, FieldValue>, notes: string) {
      return db.transaction('rw', db.entries, db.categories, async () => {
        const entry = await db.entries.get(id)
        if (!entry) throw new Error('This entry no longer exists.')
        const category = await db.categories.get(entry.categoryId)
        const fields = category?.fields ?? []
        const values = { ...entry.values }
        const units = { ...entry.units }
        for (const field of fields) {
          if (!fieldIds.includes(field.id)) continue
          const value = Object.hasOwn(updates, field.id) ? updates[field.id] : undefined
          if (value === (Object.hasOwn(values, field.id) ? values[field.id] : undefined)) continue
          validateFieldValue(field, value)
          if (value === undefined) {
            delete values[field.id]
            delete units[field.id]
          } else {
            Object.defineProperty(values, field.id, { value, enumerable: true, writable: true, configurable: true })
            Object.defineProperty(units, field.id, { value: fieldUnit(field) ?? '', enumerable: true, writable: true, configurable: true })
          }
        }
        await db.entries.put({ ...entry, values, units, notes, updatedAt: Date.now(),
          ratingScales: ratingSnapshots(fields, values, entry) })
      })
    },
    async save(draft: EntryDraft, id?: string, observationTime?: string) {
      return db.transaction('rw', db.entries, db.categories, async () => {
        const existing = id ? await db.entries.get(id) : undefined
        if (id && !existing) throw new Error('This entry no longer exists.')
        const category = await db.categories.get(draft.categoryId)
        for (const field of category?.fields ?? []) {
          const value = Object.hasOwn(draft.values, field.id) ? draft.values[field.id] : undefined
          const previous = existing && Object.hasOwn(existing.values, field.id) ? existing.values[field.id] : undefined
          if (existing?.categoryId !== draft.categoryId || value !== previous) validateFieldValue(field, value)
        }
        const entry = {
          ...saveEntryDraft(draft, existing, new Date(), observationTime),
          ratingScales: ratingSnapshots(category?.fields ?? [], draft.values,
            existing?.categoryId === draft.categoryId ? existing : undefined),
        }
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

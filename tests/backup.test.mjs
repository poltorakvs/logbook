import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { parseBackup } from '../src/core/backup.ts'
import { standardRating } from '../src/core/ratings.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

const category = (id, parentId = null) => ({ id, parentId, name: id, color: '#aabbcc' })
const date = '2025-02-14'
const draft = { categoryId: 'custom', date, title: 'Synthetic observation', notes: 'Line one\nLine two', values: { rating: 0 } }
const shortcut = {
  id: 'timer-shortcut', name: 'Timer', categoryId: 'custom', group: 'Example', fieldId: '',
  color: '#aabbcc', compact: true, icon: '', order: 0, unit: '', actionId: 'timer', amounts: [],
}
const preferences = {
  quickLogOnLaunch: true,
  analytics: { category: 'custom', period: 'Month', anchor: date, from: '', to: '' },
  overviewCategories: ['custom'],
}

function fixture(context) {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  return { db, repository: createEntryRepository(db) }
}

test('backup round-trips stored data, including ratings, paused timers, sleep and launch preferences', async (context) => {
  const { repository } = fixture(context)
  const { db, repository: target } = fixture(context)
  const now = new Date('2025-02-14T18:00:00.000Z')
  await repository.saveCategory({ ...category('custom', 'personal'), fields: [
    { id: 'rating', name: 'Rating', type: 'rating', rating: { ...standardRating, min: 0 } },
  ] })
  await repository.save(draft, undefined, '12:10:11')
  await repository.saveShortcut(shortcut)
  const timer = await repository.startTimer('custom', { title: 'Test timer', notes: '', shortcutId: shortcut.id }, +now)
  await repository.changeTimer(timer.id, { type: 'pause' }, +now + 75_000)
  await repository.updateActiveTimerFields(timer.id, { rating: 0 }, 'Synthetic detail')
  await repository.startSleep('custom', now)
  await repository.saveSleep('custom', undefined, {}, 'Sleep entry', { finishPending: true, now: new Date(+now + 28_800_000) })
  await repository.startSleep('custom', new Date(+now + 86_400_000))
  const backup = parseBackup(JSON.stringify(await repository.exportBackup(preferences, now)))
  assert.equal(backup.entries.length, 2)
  assert.equal(backup.entries.find(({ title }) => title === draft.title).ratingScales.rating.min, 0)
  assert.equal(backup.activeTimers[0].accumulatedMs, 75_000)
  assert.equal(backup.activeTimers[0].values.rating, 0)
  assert.equal(backup.pendingSleep.length, 1)
  assert.deepEqual(backup.preferences, preferences)
  await target.initialize()
  assert.deepEqual(await target.importBackup(backup, 'replace'), { saved: 5 + backup.categories.length, skipped: 0 })
  db.close()
  await db.open()
  await createEntryRepository(db).initialize()
  assert.deepEqual(JSON.parse(JSON.stringify(await target.exportBackup(preferences, now))), backup)
})

test('merge keeps local edits, skips active/finished conflicts and is safe to retry', async (context) => {
  const { repository } = fixture(context)
  const { repository: source } = fixture(context)
  const now = new Date('2025-02-14T18:00:00.000Z')
  await repository.saveCategory(category('custom'))
  await source.saveCategory(category('custom', 'personal'))
  const active = await repository.startTimer('custom', { title: '', notes: '' }, +now)
  const local = await repository.save(draft)
  const incoming = await source.save({ ...draft, title: 'Incoming entry' })
  const backup = await source.exportBackup({}, now)
  backup.entries.push({ ...incoming, id: local.id, title: 'Conflict' }, { ...incoming, id: active.id })
  assert.deepEqual(await repository.importBackup(backup, 'merge'), { saved: backup.categories.length, skipped: 3 })
  assert.deepEqual(await repository.importBackup(backup, 'merge'), { saved: 0, skipped: 3 + backup.categories.length })
  assert.ok((await repository.list()).some(({ id }) => id === incoming.id))
  assert.equal((await repository.list()).find(({ id }) => id === local.id).title, draft.title)
  assert.equal((await repository.activeTimers())[0].id, active.id)
  assert.equal((await repository.categories()).find(({ id }) => id === 'custom').parentId, null)
})

test('rejects invalid versions, values, duplicate IDs and category cycles before changing records', async (context) => {
  const { repository } = fixture(context)
  const now = new Date('2025-02-14T18:00:00.000Z')
  await repository.saveCategory(category('custom'))
  await repository.save(draft)
  const before = await repository.exportBackup({}, now)
  const invalid = [
    { ...before, version: 99 },
    { ...before, entries: [{ ...before.entries[0], date: '2025-02-30' }] },
    { ...before, entries: [before.entries[0], before.entries[0]] },
    { ...before, categories: [category('a', 'b'), category('b', 'a')] },
    { ...before, categories: [category('a', 'missing-parent')] },
  ]
  assert.throws(() => parseBackup('{'))
  for (const input of invalid) {
    await assert.rejects(repository.importBackup(input, 'replace'))
    assert.deepEqual(await repository.exportBackup({}, now), before)
  }
})

test('replace rolls back all stores on write failure and empty backups stay empty after restart', async (context) => {
  const { db, repository } = fixture(context)
  const now = new Date('2025-02-14T18:00:00.000Z')
  await repository.saveCategory(category('custom'))
  await repository.saveShortcut(shortcut)
  await repository.save(draft)
  const before = await repository.exportBackup({}, now)
  const failWrite = () => { throw new Error('Simulated storage write failure') }
  db.entries.hook('creating', failWrite)
  await assert.rejects(repository.importBackup(before, 'replace'))
  db.entries.hook('creating').unsubscribe(failWrite)
  assert.deepEqual(await repository.exportBackup({}, now), before)
  const empty = { ...before, categories: [], entries: [], shortcuts: [] }
  await repository.importBackup(empty, 'replace')
  db.close()
  await db.open()
  await createEntryRepository(db).initialize()
  assert.deepEqual(await repository.exportBackup({}, now), empty)
})

test('merge rejects a category cycle introduced by combining two valid backups', async (context) => {
  const { repository } = fixture(context)
  await repository.saveCategory(category('study', 'training'))
  const now = new Date('2025-02-14T18:00:00.000Z')
  const before = await repository.exportBackup({}, now)
  const incoming = { ...before, categories: [category('training', 'study')] }
  assert.deepEqual(parseBackup(JSON.stringify(incoming)), incoming)
  await assert.rejects(repository.importBackup(incoming, 'merge'), /cycle/)
  assert.deepEqual(await repository.exportBackup({}, now), before)
})

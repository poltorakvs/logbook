import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import Dexie, { liveQuery } from 'dexie'
import { quickActions } from '../src/core/quickActions.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'
import { standardRating } from '../src/core/ratings.ts'

test('timer shortcuts start once, coexist with counters and accept details after finishing', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  await repository.saveCategory({ id: 'session', parentId: null, name: 'Session', color: '#ffffff',
    fields: [{ id: 'effort', name: 'Effort', type: 'rating', rating: { ...standardRating, min: 0 } },
      { id: 'sets', name: 'Sets', type: 'integer' }] })
  const now = new Date(2025, 0, 5, 10, 5, 30, 123).getTime()
  const details = { title: 'Session', notes: '', shortcutId: 'start' }
  const timers = await Promise.all([repository.startTimer('session', details, now), repository.startTimer('session', details, now)])
  assert.equal(timers[0].id, timers[1].id)
  const count = await repository.logShortcut({ name: 'Counter', categoryId: 'personal', actionId: 'counter',
    fieldId: 'quantity', amounts: [3], unit: '' }, 3, new Date(now + 10))
  assert.equal(count.timestamp, now + 10)
  assert.equal(count.values.quantity, 3)
  assert.equal((await repository.activeTimers()).length, 1)
  await repository.updateActiveTimerFields(timers[0].id, { sets: 3 }, 'Added while running')
  assert.equal((await repository.activeTimers())[0].resumedAt, now)
  const session = await repository.finishTimer(timers[0].id, {}, undefined, now + 120_000, true)
  assert.equal(session.values['duration-minutes'], 2)
  assert.equal(session.values.sets, 3)
  assert.equal(session.notes, 'Added while running')
  assert.equal(Object.hasOwn(session.values, 'effort'), false)
  await repository.updateEntryDetails(session.id, ['effort'], { effort: 0 }, 'Added later')
  const saved = (await repository.list()).find(({ id }) => id === session.id)
  assert.equal(saved.timestamp, now)
  assert.equal(saved.activeIntervals.length, 1)
  assert.equal(saved.values.effort, 0)
  assert.equal((await repository.activeTimers()).length, 0)
})

test('Quick Log upgrades existing storage and preserves individually logged counters', { timeout: 5000 }, async (context) => {
  const name = crypto.randomUUID()
  const old = new Dexie(name)
  old.version(1).stores({ entries: 'id, date, categoryId', metadata: 'key' })
  const historical = { id: 'historical', categoryId: 'gym', date: '2024-01-01', values: {} }
  await old.table('entries').add(historical)
  old.close()
  const db = openDatabase(name)
  const reopened = openDatabase(name)
  context.after(async () => {
    reopened.close()
    await db.delete()
  })
  const repository = createEntryRepository(db)
  await repository.initialize()
  const shortcut = {
    id: 'test-shortcut', categoryId: 'gym', name: 'Sets', order: 1,
    actionId: 'counter', fieldId: 'sets', unit: 'sets', amounts: [1, 5],
    group: 'Training', compact: true, icon: '', color: '#5eead4',
  }
  await repository.saveShortcut(shortcut)
  const other = { ...shortcut, id: 'other', order: 2, fieldId: 'reps' }
  await repository.saveShortcut(other)
  await repository.reorderShortcuts(shortcut.id, other.id)
  const now = new Date(2026, 10, 24, 15, 42, 18, 123)
  const seen = Promise.withResolvers()
  const subscription = liveQuery(repository.list).subscribe({
    next(entries) {
      if (entries.length === 13) seen.resolve(entries)
    },
    error: seen.reject,
  })
  try {
    const entries = await Promise.all(Array.from({ length: 12 }, () => repository.logShortcut(shortcut, 5, now)))
    assert.equal(new Set(entries.map(({ id }) => id)).size, 12)
    for (const entry of entries) {
      assert.equal(entry.timestamp, now.getTime())
      assert.deepEqual(entry.values, { sets: 5 })
      assert.deepEqual(entry.units, { sets: 'sets' })
      assert.equal(entry.date, '2026-11-24')
    }
    assert.equal(quickActions.counter.total(shortcut, await seen.promise), 60)
    await repository.remove(entries[3].id)
    assert.equal(quickActions.counter.total(shortcut, await repository.list()), 55)
    assert(!(await repository.list()).some(({ id }) => id === entries[3].id))
    await assert.rejects(repository.logShortcut(shortcut, 2, now), /configured increment/)
    const saved = createEntryRepository(reopened)
    const persisted = await saved.shortcuts()
    assert.deepEqual(persisted.find(({ id }) => id === shortcut.id), { ...shortcut, order: 2 })
    assert.deepEqual((await saved.list()).find(({ id }) => id === historical.id), historical)
    await saved.removeShortcut(shortcut.id)
    assert.equal((await saved.list()).length, 12)
  } finally {
    subscription.unsubscribe()
  }
})

test('category edits keep stable links and prevent cyclic ancestry', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  const parent = { id: 'new-parent', name: 'New parent', color: '#123456', parentId: null }
  await repository.saveCategory(parent)
  const child = { id: 'new-child', name: 'Child', color: '#abcdef', parentId: parent.id, inheritColor: true }
  await repository.saveCategory(child)
  const observation = await repository.save({
    categoryId: child.id, date: '2025-03-01', title: 'Observation', notes: '', values: {},
  }, undefined, '14:32:17')
  assert.equal(new Date(observation.timestamp).getHours(), 14)
  assert.equal(new Date(observation.timestamp).getSeconds(), 17)
  await repository.saveCategory({ ...parent, name: 'Renamed', color: '#abcdef' })
  const category = (await repository.categories()).find(({ id }) => id === child.id)
  assert.deepEqual(category.path, ['Renamed', 'Child'])
  assert.equal(category.color, '#abcdef')
  assert.equal((await repository.list())[0].categoryId, child.id)
  await assert.rejects(repository.saveCategory({ ...parent, parentId: child.id }), /outside/)
  await repository.saveCategory({ ...child, parentId: null, inheritColor: false })
  assert.deepEqual((await repository.categories()).find(({ id }) => id === child.id).path, ['Child'])
})

test('additional quick actions record just the selected field', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  const shortcut = { name: 'Observation', categoryId: 'study', fieldId: 'value', unit: '', amounts: [0, 2] }
  for (const [actionId, input, value] of [
    ['measurement', 0, 0], ['intensity', 2, 2], ['completion', false, false], ['text', ' Note ', 'Note'],
  ]) {
    const entry = await repository.logShortcut({ ...shortcut, actionId }, input)
    assert.deepEqual(entry.values, { value })
  }
  await assert.rejects(repository.logShortcut({ ...shortcut, actionId: 'intensity' }, 4), /configured/)
})

test('category ordering survives reopening and stays within each parent', async (context) => {
  const name = crypto.randomUUID()
  const db = openDatabase(name)
  const second = openDatabase(name)
  context.after(async () => {
    second.close()
    await db.delete()
  })
  const repository = createEntryRepository(db)
  const childrenOf = (all, parentId) => all.filter((option) => option.parentId === parentId).map(({ id }) => id)
  await repository.moveCategory('analysis', -1)
  await repository.moveCategory('analysis', -1)
  await repository.moveCategory('training', -1)
  const child = { id: 'chronology', name: 'Chronology', color: '#123456', parentId: 'maths' }
  await repository.saveCategory(child)
  await repository.moveCategory(child.id, -1)
  await repository.saveCategory({ ...child, name: 'History' })
  db.close()
  const reopened = createEntryRepository(second)
  const categories = await reopened.categories()
  assert.deepEqual(childrenOf(categories, null), ['training', 'study', 'personal'])
  assert.deepEqual(childrenOf(categories, 'maths'), ['analysis', child.id, 'linear-algebra'])
  assert.equal(categories.find(({ id }) => id === child.id).name, 'History')
  await reopened.saveCategory({ ...child, parentId: 'study' })
  const updated = await reopened.categories()
  assert.equal(childrenOf(updated, 'study').at(-1), child.id)
  assert.deepEqual(childrenOf(updated, 'maths'), ['analysis', 'linear-algebra'])
})

test('category fields keep stable IDs and distinguish missing observations from zero and false', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  const category = {
    id: 'custom-fields', name: 'Custom fields', color: '#abcdef', parentId: null,
    fields: [
      { id: 'cycles', name: 'Cycles', type: 'integer', unit: 'cycles', required: true },
      { id: 'completed', name: 'Completed', type: 'boolean' },
      { id: 'effort', name: 'Effort', type: 'rating' },
    ],
  }
  await repository.saveCategory(category)
  const draft = { categoryId: category.id, date: '2025-01-01', title: 'Session', notes: '', values: {} }
  await assert.rejects(repository.save(draft), /Cycles/)
  await assert.rejects(repository.save({ ...draft, values: { cycles: 0, effort: 6 } }), /Effort/)
  const entry = await repository.save({ ...draft, values: { cycles: 0, completed: false } })
  assert.deepEqual(entry.values, { cycles: 0, completed: false })
  await repository.saveCategory({
    ...category,
    fields: [{ ...category.fields[0], name: 'Repetitions' }, category.fields[1]],
  })
  const reloaded = (await repository.categories()).find(({ id }) => id === category.id)
  assert.equal(reloaded.fields[0].id, 'cycles')
  assert.equal(reloaded.fields[0].name, 'Repetitions')
  assert.deepEqual((await repository.list())[0].values, entry.values)
  const shortcut = { name: 'Completion', categoryId: category.id, fieldId: 'completed', actionId: 'completion' }
  assert.deepEqual((await repository.logShortcut(shortcut, false)).values, { completed: false })
  await assert.rejects(repository.logShortcut({ ...shortcut, actionId: 'measurement' }, 2), /Completed/)
})

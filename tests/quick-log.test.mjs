import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import Dexie, { liveQuery } from 'dexie'
import { quickActions } from '../src/core/quickActions.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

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

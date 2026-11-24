import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { liveQuery } from 'dexie'
import { durationFieldId } from '../src/core/entries.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

test('versioned entries survive reopening and edits keep their identity', async (context) => {
  const name = crypto.randomUUID()
  const db = openDatabase(name)
  const repository = createEntryRepository(db)
  const other = openDatabase(name)
  const reopenedDb = openDatabase(name)
  const emptyDb = openDatabase(name)
  context.after(async () => {
    other.close()
    reopenedDb.close()
    emptyDb.close()
    await db.delete()
  })
  await Promise.all([repository.initialize(), createEntryRepository(other).initialize()])
  assert.equal((await repository.list()).length, 11)

  const draft = {
    categoryId: 'gym',
    date: '2024-02-29',
    title: '  Strength session ',
    notes: 'Warm up\nThree working sets',
    values: { [durationFieldId]: 0, 'custom-field': false },
  }
  const saved = await repository.save(draft)
  assert.match(saved.id, /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/)
  assert.equal(saved.title, 'Strength session')
  assert.equal(new Date(saved.timestamp).getHours(), 12)
  const edited = await repository.save({ ...draft, date: '2024-03-01' }, saved.id)
  assert.equal(edited.id, saved.id)
  assert.equal(edited.createdAt, saved.createdAt)
  assert.equal(new Date(edited.timestamp).getDate(), 1)
  const duplicate = await repository.duplicate(saved.id)
  assert.notEqual(duplicate.id, saved.id)
  assert.equal(duplicate.timestamp, edited.timestamp)
  assert.deepEqual(duplicate.values, draft.values)

  await repository.remove(saved.id)
  await assert.rejects(repository.save(draft, saved.id), /no longer exists/)
  await assert.rejects(repository.save({ ...draft, date: '2025-02-29' }), /valid date/)
  db.close()
  other.close()

  const reopened = createEntryRepository(reopenedDb)
  await reopened.initialize()
  const entries = await reopened.list()
  assert.equal(entries.length, 12)
  assert.deepEqual(entries.find(({ id }) => id === duplicate.id), duplicate)
  assert(!entries.some(({ id }) => id === saved.id))

  await Promise.all(entries.map(({ id }) => reopened.remove(id)))
  reopenedDb.close()
  const empty = createEntryRepository(emptyDb)
  await empty.initialize()
  assert.deepEqual(await empty.list(), [])
  emptyDb.close()
})

test('the calendar read query refreshes after saving an entry', { timeout: 5000 }, async (context) => {
  const db = openDatabase(crypto.randomUUID())
  const repository = createEntryRepository(db)
  await repository.initialize()
  context.after(() => db.delete())

  const seen = Promise.withResolvers()
  const subscription = liveQuery(repository.list).subscribe({
    next(entries) {
      if (entries.some(({ title }) => title === 'New entry')) {
        seen.resolve(entries)
      } else {
        void repository.save({
          categoryId: 'journal', date: '2025-01-01', title: 'New entry', notes: '', values: {},
        }).catch(seen.reject)
      }
    },
    error: seen.reject,
  })
  try {
    assert.equal((await seen.promise).length, 12)
  } finally {
    subscription.unsubscribe()
  }
})

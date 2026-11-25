import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import Dexie from 'dexie'
import { durationFieldId, formatDuration } from '../src/core/entries.ts'
import { elapsedTime } from '../src/core/timer.ts'
import { activityLabels, activityType, filterActivity } from '../src/core/activity.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

test('timer recovers running and paused sessions and logs on the local start date exactly once', async (context) => {
  const name = crypto.randomUUID()
  const db = openDatabase(name)
  const reopened = openDatabase(name)
  context.after(async () => {
    reopened.close()
    await db.delete()
  })
  const repository = createEntryRepository(db)
  const recovered = createEntryRepository(reopened)
  const start = new Date(2026, 10, 25, 23, 59, 55).getTime()
  const [first, second] = await Promise.all([
    repository.startTimer('gym', { title: '', notes: '' }, start),
    recovered.startTimer('gym', { title: 'Other workout', notes: '' }, start + 500),
  ])
  assert.notEqual(first.id, second.id)
  db.close()
  reopened.close()
  await reopened.open()
  const [running, otherRunning] = await recovered.activeTimers()
  assert.deepEqual(otherRunning, second)
  assert.equal(elapsedTime(running, start + 10_000), 10_000)
  await recovered.changeTimer(running.id, { type: 'pause' }, start + 10_000)
  reopened.close()
  await db.open()
  const [paused, stillRunning] = await repository.activeTimers()
  assert.equal(paused.resumedAt, null)
  assert.equal(elapsedTime(paused, start + 40_000), 10_000)
  assert.equal(elapsedTime(stillRunning, start + 40_000), 39_500)
  await repository.changeTimer(paused.id, { type: 'resume' }, start + 40_000)
  await reopened.open()
  const edited = await recovered.changeTimer(paused.id, { type: 'details', details: { title: '  Workout ', notes: 'Notes' } })
  assert.equal(elapsedTime(edited, start + 51_250), 21_250)
  await recovered.changeTimer(paused.id, { type: 'pause' }, start + 51_250)
  const finishes = await Promise.allSettled([
    repository.finishTimer(paused.id, {}, undefined, start + 90_000),
    recovered.finishTimer(paused.id, {}, undefined, start + 90_000),
  ])
  assert.equal(finishes.filter(({ status }) => status === 'fulfilled').length, 1)
  const [entry] = await recovered.list()
  assert.equal((await recovered.list()).length, 1)
  assert.equal(entry.id, running.id)
  assert.equal(entry.date, '2026-11-25')
  assert.equal(entry.timestamp, start)
  assert.equal(entry.startedAt, start)
  assert.equal(entry.endedAt, start + 90_000)
  assert.equal(entry.title, 'Workout')
  assert.equal(entry.notes, 'Notes')
  assert.equal(entry.values[durationFieldId], 21_250 / 60_000)
  assert.equal(formatDuration(entry.values[durationFieldId]), '21 sec')
  assert.deepEqual(await recovered.activeTimers(), [second])
  await recovered.editFinishedTimer(entry.id, { title: 'Updated workout', notes: 'New notes' })
  const [updated] = await recovered.list()
  assert.deepEqual(updated, { ...entry, title: 'Updated workout', notes: 'New notes', updatedAt: updated.updatedAt })
})

test('the singleton storage upgrade preserves an existing paused timer', async (context) => {
  const name = crypto.randomUUID()
  const legacy = new Dexie(name)
  legacy.version(4).stores({
    entries: 'id, date, categoryId', metadata: 'key', shortcuts: 'id', categories: 'id', timers: 'key',
  })
  const timer = {
    id: crypto.randomUUID(), categoryId: 'gym', date: '2026-11-25',
    title: 'Original session', notes: 'Saved notes', startedAt: 10_000, accumulatedMs: 5_000, resumedAt: null,
  }
  await legacy.table('timers').add({ key: 'active', ...timer })
  legacy.close()
  const db = openDatabase(name)
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  assert.deepEqual(await repository.activeTimers(), [timer])
  const another = await repository.startTimer('gym', { title: 'Another session', notes: '' })
  await repository.discardTimer(another.id)
  assert.deepEqual(await repository.activeTimers(), [timer])
})

test('activity types are recorded at creation and filters use inclusive local entry dates', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  const manual = await repository.save({ categoryId: 'gym', date: '2026-11-25', title: 'Manual', notes: '', values: {} })
  const counter = await repository.logShortcut({
    actionId: 'counter', fieldId: 'reps', categoryId: 'gym', name: 'Reps', amounts: [1], unit: 'reps',
  }, 1, new Date(2026, 10, 26, 23, 30))
  const corrected = await repository.save({ ...counter, date: '2026-11-25' }, counter.id)
  assert.equal(activityType(corrected), 'counter')
  const legacy = { ...manual, id: 'legacy', activityType: undefined }
  const entries = [manual, corrected, legacy]
  assert.equal(activityType(legacy), 'unclassified')
  assert.equal(filterActivity(entries, new Set(activityLabels.keys()), '', '').length, 3)
  assert.deepEqual(filterActivity(entries, new Set(['counter']), '2026-11-25', '2026-11-25'), [corrected])
  assert.deepEqual(filterActivity(entries, new Set(['counter', 'entry']), '', '2026-11-24'), [])
  assert.deepEqual(filterActivity(entries, new Set(), '', ''), [])
})

test('timer validates required fields and duration before finishing, and discard creates no entry', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  const repository = createEntryRepository(db)
  await repository.saveCategory({
    id: 'practice', name: 'Practice', parentId: null, color: '#123456', order: 0,
    fields: [{ id: 'rounds', name: 'Rounds', type: 'integer', required: true, unit: 'rounds' }],
  })
  const session = await repository.startTimer('practice', { title: '', notes: '' })
  await assert.rejects(repository.finishTimer(session.id, { rounds: 0 }), /Pause/)
  await repository.changeTimer(session.id, { type: 'pause' })
  await assert.rejects(repository.finishTimer(session.id, {}, 75), /Rounds/)
  await assert.rejects(repository.finishTimer(session.id, { rounds: 0 }, -1), /non-negative/)
  assert.equal((await repository.activeTimers())[0].id, session.id)
  assert.deepEqual(await repository.list(), [])
  const entry = await repository.finishTimer(session.id, { rounds: 0 }, 75)
  assert.equal(entry.title, 'Practice')
  assert.deepEqual(entry.values, { rounds: 0, [durationFieldId]: 1.25 })
  assert.deepEqual(entry.units, { rounds: 'rounds', [durationFieldId]: 'min' })
  const next = await repository.startTimer('practice', { title: '', notes: '' })
  await assert.rejects(repository.discardTimer(session.id), /no longer active/)
  await repository.discardTimer(next.id)
  assert.deepEqual(await repository.activeTimers(), [])
  assert.deepEqual(await repository.list(), [entry])
})

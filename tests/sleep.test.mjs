import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { circularClock, sleepDuration, sleepMoment, validateSleep } from '../src/core/sleep.ts'
import { resolveMetrics } from '../src/core/analytics/metrics.ts'
import { openDatabase } from '../src/storage/database.ts'
import { createEntryRepository } from '../src/storage/repository.ts'

test('night durations use elapsed time through daylight saving and travel', () => {
  const bed = sleepMoment('2025-10-25T23:00', 120)
  const wake = sleepMoment('2025-10-26T07:00', 60)
  const record = { bed, wake, awake: [], nap: false }
  validateSleep(record)
  assert.deepEqual(sleepDuration(record), { timeInBed: 540, estimate: undefined })
  const start = sleepMoment('2025-10-26T02:30', 120)
  const end = sleepMoment('2025-10-26T02:30', 60)
  const onset = sleepMoment('2025-10-26T00:00', 120)
  const detailed = { ...record, onset, awake: [{ start, end }] }
  validateSleep(detailed)
  assert.equal(sleepDuration(detailed).estimate, 420)
  assert.equal(sleepDuration({ ...detailed, actualMinutes: 0 }).estimate, 0)
  assert.throws(() => validateSleep({ ...detailed, awake: [{ start, end }, { start, end }] }))
  const travel = { ...record, wake: sleepMoment('2025-10-26T07:00', 0) }
  assert.equal(sleepDuration(travel).timeInBed, 600)
})

test('bedtimes either side of midnight average to midnight', () => {
  const { mean, regularity } = circularClock([23.5 * 60, 0.5 * 60])
  assert.ok(Math.min(mean, 1440 - mean) < 1e-8)
  assert.ok(regularity > 0.99)
  assert.equal(circularClock([0, 720]).mean, undefined)
})

test('bedtime survives reopen, and waking atomically saves an entry under the bedtime date', async (context) => {
  const db = openDatabase(crypto.randomUUID())
  context.after(() => db.delete())
  let repository = createEntryRepository(db)
  const bed = new Date(2025, 0, 5, 23, 30)
  const wake = new Date(2025, 0, 6, 7, 30)
  await repository.startSleep('personal', bed)
  db.close()
  await db.open()
  repository = createEntryRepository(db)
  assert.equal((await repository.pendingSleep())[0].bed.at, +bed)
  const entry = await repository.saveSleep('personal', undefined, {}, '', { finishPending: true, now: wake })
  assert.equal(entry.date, '2025-01-05')
  assert.equal(entry.timestamp, +bed)
  assert.equal(sleepDuration(entry.sleep).estimate, undefined)
  assert.equal((await repository.pendingSleep()).length, 0)
  await assert.rejects(repository.saveSleep('personal', undefined, {}, '', { finishPending: true, now: wake }))
  assert.equal(resolveMetrics(await repository.list(), [], [])[0].kind, 'sleep')
})

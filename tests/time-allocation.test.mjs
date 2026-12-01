import assert from 'node:assert/strict'
import test from 'node:test'
import { projectDuration, projectionBaseline, projectionRange, summarizeAllocation } from '../src/core/analytics/timeAllocation.ts'

const date = (day, hour = 0) => new Date(2025, 0, day, hour)
const timer = (observations) => ({ kind: 'timer', observations })
const point = (id, categoryId, at, value, end) => ({ entry: { id, categoryId }, at: +at, value, end: end && +end })

test('projection uses explicit coverage and distinguishes missing days from recorded zero', () => {
  const range = { start: date(1), end: date(5) }
  const metric = timer([point('one', 'a', date(1), 120), point('zero', 'a', date(2), 0)])
  assert.deepEqual(projectionBaseline(metric, range), { calendarDays: 4, observedDays: 2, denominator: 2, minutes: 60 })
  assert.equal(projectionBaseline(metric, range, true).minutes, 30)
  assert.equal(projectionBaseline(timer([]), range, true).minutes, undefined)
  assert.equal(projectionBaseline(metric, projectionRange(date(5, 10))).calendarDays, 30)
  const projection = projectDuration(120, 36)
  assert.equal(projection.weekHours, 14)
  assert.equal(projection.yearsSpent, 3)
  assert.ok(Math.abs(projection.yearDays - 30.436875) < 1e-8)
  assert.equal(projectDuration(60, 36).yearsSpent, 1.5)
})

test('overview deduplicates selected branches and counts overlapping intervals once in elapsed time', () => {
  const categories = [
    { id: 'parent', lineage: ['parent'] },
    { id: 'child', lineage: ['parent', 'child'] },
    { id: 'other', lineage: ['other'] },
  ]
  const metric = timer([
    point('base', 'parent', date(1, 9), 30),
    point('a', 'child', date(2, 10), 120, date(2, 12)),
    point('b', 'other', date(2, 11), 120, date(2, 13)),
    point('c', 'child', date(2, 10), 45),
  ])
  const summary = summarizeAllocation(metric, categories, ['parent', 'child', 'other'],
    { start: date(2), end: date(3) }, { start: date(1), end: date(2) })
  assert.deepEqual(summary.rows, [{ id: 'parent', total: 165, previous: 30 }, { id: 'other', total: 120, previous: undefined }])
  assert.equal(summary.total, 285)
  assert.equal(summary.previous, 30)
  assert.deepEqual(summary.elapsed, { minutes: 180, overlapMinutes: 60, untimedSessions: 1 })
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { format } from 'date-fns'
import { bucketSeries, periodChange, resolveMetrics, rollingAverages, summarize } from '../src/core/analytics/metrics.ts'
import { comparisonRanges, rangeFor } from '../src/core/analytics/ranges.ts'
import { durationFieldId } from '../src/core/entries.ts'

const date = (day, hour = 0) => new Date(2024, 1, day, hour)
const range = (start, end) => ({ start, end })
function entry(id, at, value, unit = 'items') {
  return { id, categoryId: 'child', activityType: 'counter', date: format(at, 'yyyy-MM-dd'),
    timestamp: +at, values: { quantity: value }, units: { quantity: unit } }
}

test('calendar totals keep explicit zero, unknown days and incompatible units separate', () => {
  const metrics = resolveMetrics([entry('a', date(1, 12), 0), entry('b', date(3, 12), 6), entry('c', date(3, 12), 500, 'g')], [], [])
  assert.equal(metrics.length, 2)
  const metric = metrics.find(({ unit }) => unit === 'items')
  const selected = range(date(1), date(5))
  assert.deepEqual(bucketSeries(metric, selected, 'Day').map(({ value }) => value), [0, null, 6, null])
  const summary = summarize(metric, selected)
  assert.equal(summary.dailyAverage, 1.5)
  assert.equal(summary.observedAverage, 3)
  assert.equal(summary.lowDay, 0)
  assert.deepEqual(rollingAverages(metric, selected, 7), [0, 0, 2, 1.5])
  for (const granularity of ['Week', 'Month', 'Year']) {
    assert.equal(bucketSeries(metric, selected, granularity).reduce((sum, { value }) => sum + (value ?? 0), 0), 6)
  }
  assert.equal(summarize(metric, range(date(5), date(7))).total, null)
  assert.equal(periodChange(metric, range(date(3), date(4)), range(date(1), date(2))).percent, null)
})

test('timer slices active intervals across midnight and counts each session once per range', () => {
  const start = date(1, 23)
  const end = date(2, 2)
  const [metric] = resolveMetrics([{
    ...entry('a', start, 0), activityType: 'timer', values: { [durationFieldId]: 120 },
    activeIntervals: [{ start: +start, end: +date(2) }, { start: +date(2, 1), end: +end }],
  }], [], [])
  const selected = range(date(1), date(3))
  assert.deepEqual(bucketSeries(metric, selected, 'Day').map(({ value }) => value), [60, 60])
  assert.equal(summarize(metric, selected).sessions, 1)
  assert.equal(summarize(metric, selected).averageSession, 120)
  assert.equal(summarize(metric, range(date(2), date(3))).total, 60)
})

test('calendar comparison aligns elapsed days and local time and respects leap months', () => {
  const now = date(3, 15)
  const selected = rangeFor('Month', now, now, now, '', '')
  assert.equal(format(selected.end, 'yyyy-MM-dd'), '2024-03-01')
  const comparison = comparisonRanges('Month', selected, now)
  assert.equal(format(comparison.previous.end, 'yyyy-MM-dd HH:mm'), '2024-01-03 15:00')
  assert.equal(comparison.current.end, now)
})

import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import { bucketSeries, observationsIn, type Metric, type Observation } from './metrics.ts'
import type { Range } from './ranges.ts'

export function projectionRange(now: Date): Range {
  return { start: addDays(startOfDay(now), -29), end: now }
}

export function projectionBaseline(metric: Metric, range: Range, allDays = false) {
  const days = bucketSeries(metric, range, 'Day')
  const recorded = days.filter(({ value }) => value !== null)
  const total = recorded.reduce((sum, { value }) => sum + (value ?? 0), 0)
  const denominator = allDays ? days.length : recorded.length
  return {
    calendarDays: days.length, observedDays: recorded.length, denominator,
    minutes: recorded.length ? total / denominator : undefined,
  }
}

export function projectDuration(dailyMinutes: number, years?: number) {
  const dailyHours = dailyMinutes / 60
  const fraction = dailyHours / 24
  return {
    weekHours: dailyHours * 7,
    monthHours: dailyHours * 365.2425 / 12,
    yearHours: dailyHours * 365.2425,
    yearDays: fraction * 365.2425,
    percent: fraction * 100,
    yearsSpent: years === undefined ? undefined : years * fraction,
  }
}

interface Branch { id: string; lineage: string[] }

export function allocationRoots(categories: Branch[], selected: string[]) {
  const ids = new Set(selected)
  return categories.filter(({ id, lineage }) => ids.has(id) &&
    !lineage.slice(0, -1).some((ancestor) => ids.has(ancestor)))
}

export function recordedElapsed(points: Observation[]) {
  const intervals = points.filter((point): point is Observation & { end: number } => point.end !== undefined)
    .sort((a, b) => a.at - b.at)
  let lastEnd = -Infinity
  let union = 0
  let combined = 0
  for (const { at, end } of intervals) {
    union += Math.max(0, end - Math.max(lastEnd, at))
    combined += end - at
    lastEnd = Math.max(lastEnd, end)
  }
  return { minutes: intervals.length ? union / 60_000 : undefined,
    overlapMinutes: (combined - union) / 60_000,
    untimedSessions: new Set(points.filter(({ end }) => end === undefined).map(({ entry }) => entry.id)).size }
}

export function summarizeAllocation(metric: Metric, categories: Branch[], selected: string[], range: Range, previous?: Range) {
  const roots = allocationRoots(categories, selected)
  const rootIds = new Set(roots.map(({ id }) => id))
  const rootByCategory = new Map(categories.map(({ id, lineage }) => [id, lineage.find((ancestor) => rootIds.has(ancestor))]))
  const observations = metric.observations.filter(({ entry }) => rootByCategory.get(entry.categoryId))
  const current = observationsIn(observations, range)
  const earlier = previous ? observationsIn(observations, previous) : []
  const days = range.end > range.start ? differenceInCalendarDays(new Date(+range.end - 1), range.start) + 1 : 0
  function byRoot(points: Observation[]) {
    const totals = new Map<string, number>()
    for (const { entry, value } of points) {
      const root = rootByCategory.get(entry.categoryId)!
      totals.set(root, (totals.get(root) ?? 0) + value)
    }
    return totals
  }
  const totals = byRoot(current)
  const previousTotals = byRoot(earlier)
  return {
    days,
    total: current.length ? current.reduce((sum, point) => sum + point.value, 0) : undefined,
    previous: earlier.length ? earlier.reduce((sum, point) => sum + point.value, 0) : undefined,
    elapsed: recordedElapsed(current),
    rows: roots.map(({ id }) => ({ id, total: totals.get(id), previous: previousTotals.get(id) })),
  }
}

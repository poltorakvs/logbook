import { addDays, differenceInCalendarDays, format, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { durationFieldId, type Entry } from '../entries.ts'
import type { CustomField } from '../fields.ts'
import type { Shortcut } from '../quickActions.ts'
import { ratingMeaning, standardRating, type RatingScale } from '../ratings.ts'
import { activityType } from '../activity.ts'
import { bucketStart, dateFromInput, nextBucket, type Granularity, type Range } from './ranges.ts'

type Kind = 'counter' | 'timer' | 'sleep' | 'measurement' | 'intensity' | 'completion' | 'text'
export interface Metric {
  id: string
  fieldId?: string
  kind: Kind
  label: string
  unit: string
  additive: boolean
  observations: Observation[]
  rating?: RatingScale
}
export interface Observation {
  entry: Entry
  value: number
  at: number
  end?: number
}

export const timerMetricId = JSON.stringify(['timer', durationFieldId, 'min', false])
interface TrackerCategory { id: string; fields?: CustomField[] }

function groupBy<T, K>(items: T[], keyFor: (item: T) => K) {
  const groups = new Map<K, T[]>()
  for (const item of items) {
    const key = keyFor(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}
function pointTime(entry: Entry) {
  return format(entry.timestamp, 'yyyy-MM-dd') === entry.date
    ? entry.timestamp : dateFromInput(entry.date)?.setHours(12) ?? entry.timestamp
}

export function resolveMetrics(entries: Entry[], categories: TrackerCategory[], shortcuts: Shortcut[]) {
  const metrics = new Map<string, Metric>()
  const categoryById = new Map(categories.map((item) => [item.id, item]))
  const shortcutsByCategory = groupBy(shortcuts, ({ categoryId }) => categoryId)
  const kinds = ['counter', 'measurement', 'intensity', 'completion', 'text']

  function metric(kind: Kind, field: string, label: string, unit = '', additive = false, rating?: RatingScale) {
    const id = JSON.stringify([kind, field, unit, additive, ...(rating ? [ratingMeaning(rating)] : [])])
    if (!metrics.has(id)) metrics.set(id, { id, fieldId: field, kind, label, unit, additive, observations: [], rating })
    return metrics.get(id)!
  }

  for (const entry of entries) {
    const category = categoryById.get(entry.categoryId)
    const configured = shortcutsByCategory.get(entry.categoryId) ?? []
    const source = activityType(entry)
    const at = pointTime(entry)
    if (entry.sleep) {
      const night = dateFromInput(entry.date)
      if (night) metric('sleep', '', 'Sleep').observations.push({ entry, value: 1, at: night.getTime() })
    }
    const duration = entry.values[durationFieldId]
    const timed = !entry.sleep && typeof duration === 'number' && Number.isFinite(duration) && duration >= 0
    if (timed) {
      const timer = metric('timer', durationFieldId, 'Timer', 'min')
      const intervals = entry.activeIntervals ?? []
      const measured = intervals.reduce((sum, interval) => sum + interval.end - interval.start, 0)
      if (measured > 0) {
        for (const interval of intervals) {
          timer.observations.push({ entry, at: interval.start, end: interval.end, value: duration * (interval.end - interval.start) / measured })
        }
      } else {
        timer.observations.push({ entry, at, value: duration })
      }
    }
    let classified = timed || source === 'timer' || Boolean(entry.sleep)
    for (const [id, raw] of Object.entries(entry.values)) {
      if (id === durationFieldId) continue
      const field = category?.fields?.find((item) => item.id === id)
      const matching = configured.filter((item) => item.fieldId === id)
      const matches = matching.filter((item) => item.actionId === source)
      const legacyKind = new Set(matching.map(({ actionId }) => actionId))
      const inferred = source === 'unclassified' && legacyKind.size === 1 ? matching[0] : undefined
      const shortcut = matches[0] ?? inferred
      const primary = entry.activityFieldId ? entry.activityFieldId === id : matches.length || Object.keys(entry.values).length === 1
      const rating = entry.ratingScales?.[id] ?? (field?.type === 'rating' ? field.rating ?? standardRating : undefined)
      const kind = rating ? 'intensity' : primary && kinds.includes(source) ? source
        : inferred?.actionId ?? (typeof raw === 'boolean' ? 'completion'
          : typeof raw === 'number' ? 'measurement' : 'text')
      if (!kinds.includes(kind)) continue
      const unit = entry.units?.[id] ?? (matching.length === 1 ? shortcut?.unit : undefined) ?? ''
      const value = kind === 'completion' ? (typeof raw === 'boolean' ? Number(raw) : undefined)
        : kind === 'text' ? 1 : typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined
      if (value === undefined) continue
      classified = true
      metric(kind as Kind, id, field?.name ?? shortcut?.name ?? id, unit,
        kind === 'measurement' && field?.additive === true, rating).observations.push({ entry, value, at })
    }
    if (!classified) metric('text', '', 'Entries').observations.push({ entry, value: 1, at })
  }

  for (const shortcut of shortcuts) {
    if (shortcut.actionId === 'timer') metric('timer', durationFieldId, 'Timer', 'min')
    if (!kinds.includes(shortcut.actionId)) continue
    const field = categoryById.get(shortcut.categoryId)?.fields?.find(({ id }) => id === shortcut.fieldId)
    const unit = field?.type === 'duration' ? 'min' : field?.unit ?? shortcut.unit
    const rating = field?.type === 'rating' ? field.rating ?? standardRating : undefined
    metric(rating ? 'intensity' : shortcut.actionId as Kind, shortcut.fieldId, field?.name ?? shortcut.name, unit,
      shortcut.actionId === 'measurement' && !rating && field?.additive === true, rating)
  }
  const priority = ['counter', 'timer', 'sleep', 'measurement', 'intensity', 'completion', 'text']
  return [...metrics.values()].sort((a, b) => Number(Boolean(b.observations.length)) - Number(Boolean(a.observations.length)) ||
    priority.indexOf(a.kind) - priority.indexOf(b.kind))
}

export function observationsIn(observations: Observation[], range: Range) {
  const start = range.start.getTime()
  const end = range.end.getTime()
  return observations.flatMap((point): Observation[] => {
    if (point.end === undefined) return point.at >= start && point.at < end ? [point] : []
    const from = Math.max(start, point.at)
    const to = Math.min(end, point.end)
    return from < to ? [{ ...point, at: from, end: to, value: point.value * (to - from) / (point.end - point.at) }] : []
  })
}

const sum = (observations: Observation[]) => observations.reduce((total, { value }) => total + value, 0)
export function aggregate(kind: Kind, points: Observation[]) {
  if (points.length === 0) return null
  return sum(points) / (kind === 'measurement' || kind === 'intensity' ? points.length : 1)
}

export function bucketSeries(metric: Metric, range: Range, granularity: Granularity) {
  const points = observationsIn(metric.observations, range)
  const groups = new Map<number, Observation[]>()
  for (const point of points) {
    let start = bucketStart(new Date(point.at), granularity)
    do {
      const end = nextBucket(start, granularity)
      const group = groups.get(start.getTime()) ?? []
      group.push(...observationsIn([point], { start, end }))
      groups.set(start.getTime(), group)
      start = end
    } while (point.end !== undefined && start.getTime() < point.end)
  }
  const buckets = []
  for (let start = bucketStart(range.start, granularity); start < range.end; start = nextBucket(start, granularity)) {
    const points = groups.get(start.getTime()) ?? []
    buckets.push({ start, value: aggregate(metric.kind, points), entries: [...new Map(points.map(({ entry }) => [entry.id, entry])).values()] })
  }
  return buckets
}

export function rollingAverages(metric: Metric, range: Range, days: number) {
  const buckets = bucketSeries(metric, { ...range, start: addDays(range.start, 1 - days) }, 'Day')
  const first = metric.observations.reduce((oldest, { at }) => Math.min(oldest, at), Infinity)
  let total = 0
  let recorded = 0
  return buckets.flatMap((bucket, i) => {
    total += bucket.value ?? 0
    recorded += Number(bucket.value !== null)
    if (i >= days) {
      total -= buckets[i - days].value ?? 0
      recorded -= Number(buckets[i - days].value !== null)
    }
    const daysSinceFirst = Number.isFinite(first) ? differenceInCalendarDays(bucket.start, first) + 1 : 0
    return bucket.start < startOfDay(range.start) ? [] : [recorded && daysSinceFirst > 0 ? total / Math.min(days, daysSinceFirst) : null]
  })
}

export function summarize(metric: Metric, range: Range) {
  const points = observationsIn(metric.observations, range)
  const daily = bucketSeries(metric, range, 'Day').flatMap(({ value }) => value === null ? [] : [value])
  const sessions = [...groupBy(points, ({ entry }) => entry.id).values()].map(sum)
  const total = aggregate(metric.kind, points)
  const trackingStart = metric.observations.reduce((first, { at }) => Math.min(first, at), Infinity)
  const start = new Date(Math.max(range.start.getTime(), trackingStart))
  const last = new Date(range.end.getTime() - 1)
  const days = start <= last ? differenceInCalendarDays(last, start) + 1 : 0
  const weeks = start <= last ? differenceInCalendarDays(startOfWeek(last, { weekStartsOn: 1 }), startOfWeek(start, { weekStartsOn: 1 })) / 7 + 1 : 0
  const firstMonth = startOfMonth(start)
  const lastMonth = startOfMonth(last)
  const months = days ? (lastMonth.getFullYear() - firstMonth.getFullYear()) * 12 + lastMonth.getMonth() - firstMonth.getMonth() + 1 : 0
  const values = points.map(({ value }) => value)
  const latest = points.reduce<Observation | undefined>((previous, point) => !previous || point.at > previous.at ? point : previous, undefined)
  return {
    total, sum: points.length ? sum(points) : null, days, weeks, months, observedDays: daily.length, count: points.length, sessions: sessions.length,
    dailyAverage: total !== null && days ? total / days : null,
    observedAverage: total !== null && daily.length ? total / daily.length : null,
    highDay: maximum(daily), lowDay: minimum(daily),
    min: minimum(values), max: maximum(values), latest,
    averageSession: sessions.length ? sum(points) / sessions.length : null, longestSession: maximum(sessions),
  }
}

const minimum = (values: number[]) => values.reduce<number | null>((min, value) => min === null ? value : Math.min(min, value), null)
const maximum = (values: number[]) => values.reduce<number | null>((max, value) => max === null ? value : Math.max(max, value), null)

export function periodChange(metric: Metric, current: Range, previous: Range) {
  const now = aggregate(metric.kind, observationsIn(metric.observations, current))
  const before = aggregate(metric.kind, observationsIn(metric.observations, previous))
  return { now, before, percent: now !== null && before !== null && before !== 0 ? (now - before) / Math.abs(before) * 100 : null }
}

export function distribution(metric: Metric, range: Range, group: (point: Observation) => string) {
  return new Map([...groupBy(observationsIn(metric.observations, range), group)].map(([key, points]) => [key, sum(points)]))
}

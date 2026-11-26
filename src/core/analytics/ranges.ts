import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, format, isValid, parseISO, startOfDay, startOfMonth, startOfWeek, startOfYear } from 'date-fns'

export const periods = ['Day', 'Week', 'Month', 'Year', 'All time', 'Custom'] as const
export type Period = typeof periods[number]
export type Granularity = 'Hour' | 'Day' | 'Week' | 'Month' | 'Year'
export interface Range { start: Date; end: Date }

export const localDate = (date: Date | number) => format(date, 'yyyy-MM-dd')
const weekOptions = { weekStartsOn: 1 } as const

export function dateFromInput(value: string) {
  const date = parseISO(value)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(date) ? date : undefined
}

export function rangeFor(period: Period, anchor: Date, earliest: Date, latest: Date, from: string, to: string): Range | undefined {
  switch (period) {
    case 'Day': return { start: startOfDay(anchor), end: addDays(startOfDay(anchor), 1) }
    case 'Week': return { start: startOfWeek(anchor, weekOptions), end: addWeeks(startOfWeek(anchor, weekOptions), 1) }
    case 'Month': return { start: startOfMonth(anchor), end: addMonths(startOfMonth(anchor), 1) }
    case 'Year': return { start: startOfYear(anchor), end: addYears(startOfYear(anchor), 1) }
    case 'All time': return { start: startOfDay(earliest), end: addDays(startOfDay(latest), 1) }
    case 'Custom': {
      const start = dateFromInput(from)
      const end = dateFromInput(to)
      return start && end && start <= end ? { start, end: addDays(end, 1) } : undefined
    }
  }
}

export function moveAnchor(period: Period, anchor: Date, direction: number) {
  switch (period) {
    case 'Day': return addDays(anchor, direction)
    case 'Week': return addWeeks(anchor, direction)
    case 'Month': return addMonths(anchor, direction)
    case 'Year': return addYears(anchor, direction)
    default: return anchor
  }
}

export function comparisonRanges(period: Period, range: Range, now: Date) {
  if (period === 'All time' || range.start > now) return undefined
  const days = differenceInCalendarDays(range.end, range.start)
  const previous = period === 'Custom'
    ? { start: addDays(range.start, -days), end: range.start }
    : rangeFor(period, moveAnchor(period, range.start, -1), range.start, range.start, '', '')!
  if (range.end <= now) return { current: range, previous }
  const elapsedDays = differenceInCalendarDays(now, range.start)
  const cutoff = addDays(previous.start, elapsedDays)
  cutoff.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds())
  if (cutoff <= previous.end) return { current: { start: range.start, end: now }, previous: { start: previous.start, end: cutoff } }
  return { current: { start: range.start, end: addDays(range.start, differenceInCalendarDays(previous.end, previous.start)) }, previous }
}

export function defaultGranularity(period: Period, range: Range): Granularity {
  const days = differenceInCalendarDays(range.end, range.start)
  if (period === 'Day') return 'Hour'
  if (days > 365 * 5) return 'Year'
  return days > 62 ? 'Month' : 'Day'
}

export function bucketStart(date: Date, granularity: Granularity) {
  switch (granularity) {
    case 'Hour': {
      const start = startOfDay(date).getTime()
      return new Date(start + Math.floor((date.getTime() - start) / 3_600_000) * 3_600_000)
    }
    case 'Day': return startOfDay(date)
    case 'Week': return startOfWeek(date, weekOptions)
    case 'Month': return startOfMonth(date)
    case 'Year': return startOfYear(date)
  }
}

export function nextBucket(date: Date, granularity: Granularity) {
  switch (granularity) {
    case 'Hour': return new Date(date.getTime() + 3_600_000)
    case 'Day': return addDays(date, 1)
    case 'Week': return addWeeks(date, 1)
    case 'Month': return addMonths(date, 1)
    case 'Year': return addYears(date, 1)
  }
}

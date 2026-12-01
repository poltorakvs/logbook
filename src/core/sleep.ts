import { format } from 'date-fns'
import type { Entry } from './entries.ts'

const minute = 60_000
const day = 1440

export interface SleepMoment {
  at: number
  local: string
  offset: number
}

export interface SleepRecord {
  bed: SleepMoment
  onset?: SleepMoment
  wake: SleepMoment
  awake: { start: SleepMoment; end: SleepMoment }[]
  actualMinutes?: number
  nap: boolean
}

export interface PendingSleep {
  id: string
  categoryId: string
  bed: SleepMoment
}

export function captureSleepMoment(date: Date): SleepMoment {
  return { at: +date, local: format(date, "yyyy-MM-dd'T'HH:mm:ss.SSS"), offset: -date.getTimezoneOffset() }
}

export function sleepMoment(local: string, explicitOffset?: number): SleepMoment {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(local) ||
    (explicitOffset !== undefined && (!Number.isInteger(explicitOffset) || Math.abs(explicitOffset) > 14 * 60))) {
    throw new Error('Enter a valid sleep date, time and UTC offset.')
  }
  const wall = Date.parse(local + 'Z')
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, local.length) !== local) {
    throw new Error('Enter a valid sleep date and time.')
  }
  if (explicitOffset !== undefined) return { at: wall - explicitOffset * minute, local, offset: explicitOffset }
  const browserLocal = new Date(local)
  const moment = captureSleepMoment(browserLocal)
  if (!moment.local.startsWith(local)) throw new Error('This local time falls in a clock change. Enter its UTC offset or choose another time.')
  return { ...moment, local }
}

export function sleepDuration(record: SleepRecord) {
  const { bed, onset, wake, awake, actualMinutes } = record
  const timeInBed = (wake.at - bed.at) / minute
  const start = onset?.at ?? bed.at
  const awakeMinutes = awake.reduce((sum, interval) => sum + (interval.end.at - interval.start.at) / minute, 0)
  const estimate = actualMinutes ?? (onset ? (wake.at - start) / minute - awakeMinutes : undefined)
  return { timeInBed, estimate }
}

export function validateSleep(record: SleepRecord) {
  const { bed, onset, wake, awake, actualMinutes } = record
  const moments = [bed, wake, ...(onset ? [onset] : []), ...awake.flatMap(({ start, end }) => [start, end])]
  if (moments.some(({ at, local, offset }) => at !== sleepMoment(local, offset).at) ||
    wake.at <= bed.at || (onset && (onset.at < bed.at || onset.at > wake.at))) {
    throw new Error('Wake time must follow bedtime, with sleep onset between them.')
  }
  let last = onset?.at ?? bed.at
  for (const { start, end } of [...awake].sort((a, b) => a.start.at - b.start.at)) {
    if (start.at < last || end.at <= start.at || end.at > wake.at) {
      throw new Error('Awake periods must be inside the session and cannot overlap.')
    }
    last = end.at
  }
  if (actualMinutes !== undefined && (!Number.isFinite(actualMinutes) || actualMinutes < 0 || actualMinutes > sleepDuration(record).timeInBed)) {
    throw new Error('Enter an actual sleep duration between zero and the time in bed.')
  }
}

export function sleepClock(moment: SleepMoment) {
  const [hour, minutes, seconds = 0] = moment.local.slice(11).split(':').map(Number)
  return hour * 60 + minutes + seconds / 60
}

export function circularClock(values: number[]) {
  if (!values.length) return { mean: undefined, regularity: undefined }
  const angle = 2 * Math.PI / day
  const x = values.reduce((sum, value) => sum + Math.cos(value * angle), 0)
  const y = values.reduce((sum, value) => sum + Math.sin(value * angle), 0)
  const regularity = Math.hypot(x, y) / values.length
  const mean = regularity > 1e-8 ? (Math.atan2(y, x) / angle + day) % day : undefined
  return { mean, regularity }
}

export function sleepStats(entries: (Entry & { sleep: SleepRecord })[]) {
  const beds = entries.map(({ sleep }) => sleepClock(sleep.bed))
  const wakes = entries.map(({ sleep }) => sleepClock(sleep.wake))
  const durations = entries.map(({ sleep }) => sleepDuration(sleep))
  const estimates = durations.flatMap(({ estimate }) => estimate === undefined ? [] : [estimate])
  const bedtime = circularClock(beds)
  const wake = circularClock(wakes)
  const relative = beds.map((clock) => ((clock - (bedtime.mean ?? 0) + day * 1.5) % day) - day / 2)
  const edge = (values: number[], pick: (a: number, b: number) => number) => values.length && bedtime.mean !== undefined
    ? (values.reduce(pick) + bedtime.mean + day) % day : undefined
  const timeInBed = durations.reduce((sum, row) => sum + row.timeInBed, 0)
  const sleep = estimates.reduce((sum, estimate) => sum + estimate, 0)
  return {
    bedtime, wake, earliest: edge(relative, Math.min), latest: edge(relative, Math.max),
    timeInBed, sleep, estimatedCount: estimates.length,
    averageBed: durations.length ? timeInBed / durations.length : undefined,
    averageSleep: estimates.length ? sleep / estimates.length : undefined,
  }
}

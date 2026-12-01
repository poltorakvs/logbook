import { format } from 'date-fns'
import { durationFieldId, newEntryId, type Entry, type FieldValue } from './entries.ts'
import type { ActiveInterval } from './entries.ts'
import type { RatingScale } from './ratings.ts'

export interface TimerDetails {
  title: string
  notes: string
  shortcutId?: string
}

export interface ActiveTimer extends TimerDetails {
  id: string
  categoryId: string
  date: string
  startedAt: number
  accumulatedMs: number
  resumedAt: number | null
  activeIntervals?: ActiveInterval[]
  values?: Record<string, FieldValue>
  ratingScales?: Record<string, RatingScale>
}

export type TimerChange =
  | { type: 'pause' | 'resume' }
  | { type: 'details'; details: TimerDetails }

export function startTimer(categoryId: string, details: TimerDetails, now: number): ActiveTimer {
  return {
    ...details,
    id: newEntryId(),
    categoryId,
    date: format(now, 'yyyy-MM-dd'),
    startedAt: now,
    accumulatedMs: 0,
    resumedAt: now,
    activeIntervals: [],
  }
}

export function elapsedTime(timer: ActiveTimer, now: number) {
  return timer.accumulatedMs + (timer.resumedAt === null ? 0 : Math.max(0, now - timer.resumedAt))
}

export function changeTimer(timer: ActiveTimer, change: TimerChange, now: number): ActiveTimer {
  switch (change.type) {
    case 'details': return { ...timer, ...change.details }
    case 'pause': return {
      ...timer,
      accumulatedMs: elapsedTime(timer, now),
      activeIntervals: timer.activeIntervals && timer.resumedAt !== null && now > timer.resumedAt
        ? [...timer.activeIntervals, { start: timer.resumedAt, end: now }] : timer.activeIntervals,
      resumedAt: null,
    }
    case 'resume': return { ...timer, resumedAt: timer.resumedAt ?? now }
  }
}

export function timerEntry(
  timer: ActiveTimer, categoryName: string, values: Record<string, FieldValue>,
  units: Record<string, string>, now: number, durationSeconds?: number,
): Entry {
  if (timer.resumedAt !== null) throw new Error('Pause the session before saving it.')
  if (durationSeconds !== undefined && (!Number.isSafeInteger(durationSeconds) || durationSeconds < 0)) {
    throw new Error('Enter a non-negative duration in whole seconds.')
  }
  return {
    id: timer.id,
    activityType: 'timer',
    categoryId: timer.categoryId,
    date: timer.date,
    title: timer.title.trim() || categoryName,
    notes: timer.notes,
    timestamp: timer.startedAt,
    startedAt: timer.startedAt,
    endedAt: Math.max(timer.startedAt, now),
    ...(timer.activeIntervals?.length ? { activeIntervals: timer.activeIntervals } : {}),
    createdAt: now,
    updatedAt: now,
    values: { ...values, [durationFieldId]: durationSeconds === undefined ? timer.accumulatedMs / 60_000 : durationSeconds / 60 },
    units: { ...units, [durationFieldId]: 'min' },
  }
}

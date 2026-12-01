import { format, isValid, parseISO } from 'date-fns'

import type { RatingScale } from './ratings.ts'
import type { SleepRecord } from './sleep.ts'

export type FieldValue = string | number | boolean | string[]
export interface ActiveInterval { start: number; end: number }

export interface EntryDraft {
  categoryId: string
  date: string
  title: string
  notes: string
  values: Record<string, FieldValue>
  units?: Record<string, string>
  startedAt?: number
  endedAt?: number
}

export interface Entry extends EntryDraft {
  id: string
  ratingScales?: Record<string, RatingScale>
  sleep?: SleepRecord
  activityType?: string
  activityFieldId?: string
  activeIntervals?: ActiveInterval[]
  timestamp: number
  createdAt: number
  updatedAt: number
}

export const durationFieldId = 'duration-minutes'

export function newEntryId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function saveEntryDraft(draft: EntryDraft, existing?: Entry, now = new Date(), observationTime?: string): Entry {
  const date = parseISO(draft.date)
  const title = draft.title.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || !isValid(date)) {
    throw new Error('Choose a valid date.')
  }
  if (!title || !draft.categoryId) throw new Error('Enter a title and choose a category.')

  let timestamp = existing?.timestamp ?? now.getTime()
  if ((existing?.date ?? format(now, 'yyyy-MM-dd')) !== draft.date) {
    // Use local noon for a backdated log with no user-supplied time.
    date.setHours(12)
    timestamp = date.getTime()
  }

  if (observationTime !== undefined) {
    const observed = parseISO(draft.date + 'T' + observationTime)
    if (!isValid(observed) || format(observed, 'yyyy-MM-dd') !== draft.date) {
      throw new Error('Choose a valid local time.')
    }
    timestamp = observed.getTime()
  }

  return {
    ...draft,
    title,
    id: existing?.id ?? newEntryId(),
    activityType: existing?.activityType ?? (existing ? undefined : 'entry'),
    ...(existing?.activityFieldId ? { activityFieldId: existing.activityFieldId } : {}),
    ...(existing?.sleep ? { sleep: existing.sleep } : {}),
    ...(existing?.date === draft.date && existing.timestamp === timestamp && existing.activeIntervals
      ? { activeIntervals: existing.activeIntervals } : {}),
    timestamp,
    createdAt: existing?.createdAt ?? now.getTime(),
    updatedAt: now.getTime(),
  }
}

export function formatDuration(value: FieldValue | undefined) {
  if (typeof value !== 'number') return ''
  const totalSeconds = Math.floor(value * 60 + 1e-8)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor(totalSeconds / 60) % 60
  const seconds = totalSeconds % 60
  return [
    hours ? hours + ' hr' : '',
    minutes || !totalSeconds ? minutes + ' min' : '',
    seconds ? seconds + ' sec' : '',
  ].filter(Boolean).join(' ')
}

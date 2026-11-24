import { format, setDate, startOfDay, subDays } from 'date-fns'

import { durationFieldId, saveEntryDraft } from '../core/entries.ts'

const samples = [
  [0, 'linear-algebra', 'Linear algebra', 45, 'Reviewed eigenvectors and worked through three practice problems.'],
  [0, 'gym', 'Upper body', 55, 'Bench press, rows and shoulder presses.'],
  [0, 'reading', 'Reading', 20, 'Finished the current chapter.'],
  [0, 'physics', 'Physics review', 30, 'Revisited the notes on rotational motion.'],
  [1, 'journal', 'Journal', null, 'Wrote down what went well and planned tomorrow.'],
  [2, 'running', 'Easy run', 28, 'Kept the pace conversational.'],
  [3, 'programming', 'Programming', 60, 'Worked through recursion exercises.'],
  [5, 'gym', 'Lower body', 50, 'Squats, Romanian deadlifts and calf raises.'],
  [7, 'analysis', 'Analysis practice', 40, 'Reviewed limits and continuity.'],
  [9, 'reading', 'Reading', 25, 'Made notes on the first two sections.'],
  [12, 'physics', 'Physics problems', 50, 'Completed the momentum problem set.'],
] as const

export function sampleEntries(now: Date) {
  const today = startOfDay(now)
  const first = setDate(today, 1)
  return samples.map(([daysAgo, categoryId, title, duration, notes]) => {
    const date = subDays(today, daysAgo)
    return saveEntryDraft({
      title, notes, categoryId,
      date: format(date < first ? first : date, 'yyyy-MM-dd'),
      values: duration === null ? {} : { [durationFieldId]: duration },
    }, undefined, now)
  })
}

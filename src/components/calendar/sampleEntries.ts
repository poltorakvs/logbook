import { format, setDate, startOfDay, subDays } from 'date-fns'

import { categories } from './categories'

const samples = [
  [0, 'linear-algebra', 'Linear algebra', '45 min', 'Reviewed eigenvectors and worked through three practice problems.'],
  [0, 'gym', 'Upper body', '55 min', 'Bench press, rows and shoulder presses.'],
  [0, 'reading', 'Reading', '20 min', 'Finished the current chapter.'],
  [0, 'physics', 'Physics review', '30 min', 'Revisited the notes on rotational motion.'],
  [1, 'journal', 'Journal', '', 'Wrote down what went well and planned tomorrow.'],
  [2, 'running', 'Easy run', '28 min', 'Kept the pace conversational.'],
  [3, 'programming', 'Programming', '1 hr', 'Worked through recursion exercises.'],
  [5, 'gym', 'Lower body', '50 min', 'Squats, Romanian deadlifts and calf raises.'],
  [7, 'analysis', 'Analysis practice', '40 min', 'Reviewed limits and continuity.'],
  [9, 'reading', 'Reading', '25 min', 'Made notes on the first two sections.'],
  [12, 'physics', 'Physics problems', '50 min', 'Completed the momentum problem set.'],
] as const

export function sampleEntries(now: Date) {
  const today = startOfDay(now)
  const first = setDate(today, 1)
  return samples.map(([daysAgo, category, title, duration, notes], id) => {
    const date = subDays(today, daysAgo)
    return {
      id, title, duration, notes,
      date: format(date < first ? first : date, 'yyyy-MM-dd'),
      category: categories.find(({ id }) => id === category)!,
    }
  })
}

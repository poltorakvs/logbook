import { format, setDate, startOfDay, subDays } from 'date-fns'

const categories = [
  { name: 'Study', color: '#a5b4fc' },
  { name: 'Training', color: '#6ee7b7' },
  { name: 'Personal', color: '#fcd38d' },
] as const

const samples = [
  [0, 0, 'Linear algebra', '45 min', 'Reviewed eigenvectors and worked through three practice problems.'],
  [0, 1, 'Upper body', '55 min', 'Bench press, rows and shoulder presses.'],
  [0, 2, 'Reading', '20 min', 'Finished the current chapter.'],
  [0, 0, 'Physics review', '30 min', 'Revisited the notes on rotational motion.'],
  [1, 2, 'Journal', '', 'Wrote down what went well and planned tomorrow.'],
  [2, 1, 'Easy run', '28 min', 'Kept the pace conversational.'],
  [3, 0, 'Programming', '1 hr', 'Worked through recursion exercises.'],
  [5, 1, 'Lower body', '50 min', 'Squats, Romanian deadlifts and calf raises.'],
  [7, 0, 'Analysis practice', '40 min', 'Reviewed limits and continuity.'],
  [9, 2, 'Reading', '25 min', 'Made notes on the first two sections.'],
  [12, 0, 'Physics problems', '50 min', 'Completed the momentum problem set.'],
] as const

export function sampleEntries(now: Date) {
  const today = startOfDay(now)
  const first = setDate(today, 1)
  return samples.map(([daysAgo, category, title, duration, notes], id) => {
    const date = subDays(today, daysAgo)
    return {
      id, title, duration, notes,
      date: format(date < first ? first : date, 'yyyy-MM-dd'),
      category: categories[category],
    }
  })
}

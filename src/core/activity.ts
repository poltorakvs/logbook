import type { Entry } from './entries.ts'
import { quickActions } from './quickActions.ts'

export const activityLabels = new Map([
  ['timer', 'Timer'],
  ...Object.entries(quickActions).filter(([id]) => id !== 'timer' && id !== 'form')
    .map(([id, { label }]): [string, string] => [id, label]),
  ['entry', 'Calendar entry'],
  ['unclassified', 'Unclassified'],
])

export function activityType(entry: Entry) {
  if (entry.activityType && activityLabels.has(entry.activityType)) return entry.activityType
  if (entry.startedAt !== undefined && entry.endedAt !== undefined) return 'timer'
  return 'unclassified'
}

export function filterActivity(entries: Entry[], types: ReadonlySet<string>, from: string, to: string) {
  return entries.filter((entry) =>
    types.has(activityType(entry)) && (!from || entry.date >= from) && (!to || entry.date <= to),
  ).sort((a, b) => b.timestamp - a.timestamp)
}

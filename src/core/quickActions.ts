import type { Entry, FieldValue } from './entries.ts'

export interface Shortcut {
  id: string
  categoryId: string
  name: string
  icon: string
  color: string
  group: string
  compact: boolean
  order: number
  actionId: string
  fieldId: string
  unit: string
  amounts: number[]
  target?: number
}

interface QuickAction {
  label: string
  values(shortcut: Shortcut, input: number): Record<string, FieldValue>
  total(shortcut: Shortcut, entries: Entry[]): number
}

export const quickActions: Record<string, QuickAction> = {
  counter: {
    label: 'Counter',
    values(shortcut, input) {
      if (!Number.isFinite(input) || input === 0 || !shortcut.amounts.includes(input)) {
        throw new Error('Choose a configured increment.')
      }
      return { [shortcut.fieldId]: input }
    },
    total(shortcut, entries) {
      return entries.reduce((total, entry) => {
        const value = entry.values[shortcut.fieldId]
        return typeof value === 'number' ? total + value : total
      }, 0)
    },
  },
}

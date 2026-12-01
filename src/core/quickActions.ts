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
  showRecency?: boolean
  followUp?: boolean
}

export type ActionInput = number | boolean | string

interface QuickAction {
  label: string
  control: 'increments' | 'number' | 'scale' | 'boolean' | 'text' | 'timer' | 'form' | 'sleep'
  values(shortcut: Shortcut, input: ActionInput): Record<string, FieldValue>
  total?(shortcut: Shortcut, entries: Entry[]): number
}

export const quickActions: Record<string, QuickAction> = {
  timer: { label: 'Timer', control: 'timer', values: () => ({}) },
  sleep: { label: 'Sleep', control: 'sleep', values: () => ({}) },
  form: { label: 'Multi-field entry', control: 'form', values: () => ({}) },
  counter: {
    label: 'Counter',
    control: 'increments',
    values(shortcut, input) {
      if (typeof input !== 'number' || !Number.isFinite(input) || input === 0 || !shortcut.amounts.includes(input)) {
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
  measurement: {
    label: 'Measurement',
    control: 'number',
    values(shortcut, input) {
      if (typeof input !== 'number' || !Number.isFinite(input)) throw new Error('Enter a valid number.')
      return { [shortcut.fieldId]: input }
    },
  },
  intensity: {
    label: 'Intensity',
    control: 'scale',
    values(shortcut, input) {
      if (typeof input !== 'number' || !shortcut.amounts.includes(input)) throw new Error('Choose a configured value.')
      return { [shortcut.fieldId]: input }
    },
  },
  completion: {
    label: 'Completion',
    control: 'boolean',
    values(shortcut, input) {
      if (typeof input !== 'boolean') throw new Error('Choose a completion state.')
      return { [shortcut.fieldId]: input }
    },
  },
  text: {
    label: 'Quick note',
    control: 'text',
    values(shortcut, input) {
      if (typeof input !== 'string' || !input.trim()) throw new Error('Enter a note.')
      return { [shortcut.fieldId]: input.trim() }
    },
  },
}

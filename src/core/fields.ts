import type { FieldValue } from './entries.ts'

import { standardRating, validRating, type RatingScale } from './ratings.ts'

export const fieldTypes = {
  text: 'Text', longText: 'Long text', number: 'Number', integer: 'Integer',
  decimal: 'Decimal', boolean: 'Yes / No', duration: 'Duration (minutes)',
  selection: 'Selection', rating: 'Rating',
} as const

export interface CustomField {
  id: string
  name: string
  type: keyof typeof fieldTypes
  unit?: string
  required?: boolean
  additive?: boolean
  options?: string[]
  rating?: RatingScale
}

export function fieldUnit(field: CustomField) {
  return field.type === 'duration' ? 'min' : field.unit
}

export function parseFieldValue(field: CustomField, input: string): FieldValue | undefined {
  if (!input.trim()) return undefined
  switch (field.type) {
    case 'text': case 'longText': return input
    case 'selection': return input
    case 'boolean': return input === 'true'
    default: {
      const number = Number(input)
      if (!Number.isFinite(number)) throw new Error('Enter a number for ' + field.name + '.')
      return number
    }
  }
}

export function validateFieldValue(field: CustomField, value: FieldValue | undefined) {
  if (value === undefined ? field.required : !isFieldValue(field, value)) {
    throw new Error('Enter a valid value for ' + field.name + '.')
  }
}

function isFieldValue(field: CustomField, value: FieldValue) {
  switch (field.type) {
    case 'text': case 'longText': return typeof value === 'string' && Boolean(value.trim())
    case 'selection': return typeof value === 'string' && Boolean(field.options?.includes(value))
    case 'boolean': return typeof value === 'boolean'
    case 'integer': return typeof value === 'number' && Number.isSafeInteger(value)
    case 'duration': return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    case 'rating': return validRating(field.rating ?? standardRating, value)
    default: return typeof value === 'number' && Number.isFinite(value)
  }
}

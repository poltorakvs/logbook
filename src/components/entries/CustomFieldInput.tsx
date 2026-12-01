import type { FieldValue } from '../../core/entries'
import { fieldUnit, type CustomField } from '../../core/fields'
import { standardRating } from '../../core/ratings'
import { RatingInput } from './RatingInput'

export function CustomFieldInput({ field, value, required, useDefault = true }: {
  field: CustomField
  value?: FieldValue
  required: boolean
  useDefault?: boolean
}) {
  const name = 'custom-' + field.id
  const initial = String(value ?? '')
  if (field.type === 'rating') {
    const scale = field.rating ?? standardRating
    return <RatingInput name={name} label={field.name} scale={scale} required={required}
      initial={String(value ?? (useDefault ? scale.defaultValue : undefined) ?? '')} />
  }
  const unit = fieldUnit(field)
  const options = field.type === 'boolean' ? [['true', 'Yes'], ['false', 'No']] :
    (field.options ?? []).map((option) => [option, option])
  const numeric = !['text', 'longText', 'selection', 'boolean'].includes(field.type)
  return (
    <label>{field.name}{unit ? ' (' + unit + ')' : ''}
      {field.type === 'longText' ? <textarea name={name} defaultValue={initial} required={required} rows={3} /> :
        field.type === 'selection' || field.type === 'boolean' ? (
          <select name={name} defaultValue={initial} required={required}>
            <option value="">Choose an option</option>
            {initial && !options.some(([id]) => id === initial) && <option value={initial}>{initial}</option>}
            {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        ) : (
          <input name={name} defaultValue={initial} required={required} type={numeric ? 'number' : 'text'}
            step={field.type === 'number' || field.type === 'decimal' ? 'any' : 1}
            min={field.type === 'duration' ? 0 : undefined} />
        )}
    </label>
  )
}

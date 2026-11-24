import type { FieldValue } from '../../core/entries'
import { fieldUnit, type CustomField } from '../../core/fields'

export function CustomFieldInput({ field, value, required }: {
  field: CustomField
  value?: FieldValue
  required: boolean
}) {
  const name = 'custom-' + field.id
  const initial = String(value ?? '')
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
            min={field.type === 'rating' ? 1 : field.type === 'duration' ? 0 : undefined}
            max={field.type === 'rating' ? 5 : undefined} />
        )}
    </label>
  )
}

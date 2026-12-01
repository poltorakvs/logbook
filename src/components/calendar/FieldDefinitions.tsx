import { newEntryId } from '../../core/entries'
import { fieldTypes, type CustomField } from '../../core/fields'
import { standardRating } from '../../core/ratings'
import { RatingDefinition } from './RatingDefinition'

export function FieldDefinitions({ fields, onChange }: {
  fields: CustomField[]
  onChange: (fields: CustomField[]) => void
}) {
  function update(id: string, patch: Partial<CustomField>) {
    onChange(fields.map((field) => field.id === id ? { ...field, ...patch } : field))
  }

  return (
    <div className="custom-fields">
      <h2>Custom fields</h2>
      {fields.map((field) => (
        <fieldset key={field.id} className="custom-field-row" aria-label={field.name || 'New field'}>
          <label>Field name<input required value={field.name} onChange={(event) => update(field.id, { name: event.target.value })} /></label>
          <label>Type<select value={field.type} onChange={(event) => update(field.id, { type: event.target.value as CustomField['type'], additive: false })}>
            {Object.entries(fieldTypes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          {field.type === 'rating' && <RatingDefinition scale={field.rating ?? standardRating}
            onChange={(rating) => update(field.id, { rating })} />}
          {field.type === 'selection' && <label>Choices (comma-separated)
            <input required defaultValue={field.options?.join(', ')} onChange={(event) => update(field.id, {
              options: [...new Set(event.target.value.split(',').map((value) => value.trim()).filter(Boolean))],
            })} />
          </label>}
          {['integer', 'decimal', 'number'].includes(field.type) && <label className="shortcut-check">
            <input type="checkbox" checked={field.additive ?? false}
              onChange={(event) => update(field.id, { additive: event.target.checked })} /> Sum measurements in analytics
          </label>}
          {['integer', 'decimal', 'number'].includes(field.type) && <label>Unit
            <input value={field.unit ?? ''} onChange={(event) => update(field.id, { unit: event.target.value })} />
          </label>}
          <label className="shortcut-check"><input type="checkbox" checked={field.required ?? false}
            onChange={(event) => update(field.id, { required: event.target.checked })} /> Required for new entries</label>
          <button className="today-button" type="button" onClick={() => onChange(fields.filter(({ id }) => id !== field.id))}>Remove field</button>
        </fieldset>
      ))}
      <button className="today-button" type="button" onClick={() => onChange([...fields, { id: newEntryId(), name: '', type: 'text' }])}>Add field</button>
    </div>
  )
}

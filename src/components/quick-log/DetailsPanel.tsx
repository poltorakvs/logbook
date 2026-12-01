import { useState, type FormEvent } from 'react'
import type { Entry, FieldValue } from '../../core/entries'
import { parseFieldValue, type CustomField } from '../../core/fields'
import { CustomFieldInput } from '../entries/CustomFieldInput'

export function DetailsPanel({ fields, entry, onSave, onClose }: {
  fields: CustomField[]
  entry?: { values?: Entry['values']; notes: string }
  onSave: (values: Record<string, FieldValue>, notes: string) => Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const values: Record<string, FieldValue> = Object.create(null)
      for (const field of fields) {
        const value = parseFieldValue(field, String(form.get('custom-' + field.id) ?? ''))
        if (value !== undefined) values[field.id] = value
      }
      await onSave(values, String(form.get('notes') ?? ''))
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save details.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="quick-details" onSubmit={(event) => void submit(event)}>
    <fieldset disabled={busy}>
      <legend>{entry ? 'Add details' : 'Log entry'}</legend>
      {fields.map((field) => <CustomFieldInput key={field.id} field={field} value={entry?.values?.[field.id]}
        required={!entry && Boolean(field.required)} useDefault={!entry} />)}
      <label>Notes<textarea name="notes" rows={2} defaultValue={entry?.notes} /></label>
      <div className="quick-controls">
        <button type="button" className="today-button" onClick={onClose}>{entry ? 'Skip' : 'Cancel'}</button>
        <button className="today-button">Save</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

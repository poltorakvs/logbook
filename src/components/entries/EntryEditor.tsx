import { useEffect, useRef, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { durationFieldId, type Entry, type EntryDraft } from '../../core/entries'
import { fieldUnit, parseFieldValue } from '../../core/fields'
import { ratingText } from '../../core/ratings'
import { CustomFieldInput } from './CustomFieldInput'
import { useCategories } from '../calendar/useCategories'
import { SleepEditor } from '../quick-log/SleepEditor'

interface Props {
  entry?: Entry
  editTime?: boolean
  date: string
  categoryId: string
  onClose: () => void
  onSave: (draft: EntryDraft, id?: string, observationTime?: string) => Promise<void>
  onDuplicate: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function EntryEditor(props: Props) {
  return props.entry?.sleep ? <SleepEntryEditor {...props} entry={props.entry} /> : <StandardEntryEditor {...props} />
}

function SleepEntryEditor({ entry, onClose, onDuplicate, onDelete }: Props & { entry: Entry }) {
  const ref = useRef<HTMLDialogElement>(null)
  const categories = useCategories()
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  async function change(action: (id: string) => Promise<void>) {
    try {
      await action(entry.id)
      onClose()
    } catch {
      setError('Could not change this sleep entry.')
    }
  }
  return <dialog ref={ref} className="entry-editor" aria-label="Edit sleep"
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <SleepEditor key={entry.id} categoryId={entry.categoryId}
      fields={categories?.find(({ id }) => id === entry.categoryId)?.fields ?? []}
      entry={entry} onClose={onClose} onSaved={() => {}} />
    <div className="entry-actions">
      <button type="button" onClick={() => void change(onDuplicate)}>Duplicate</button>
      <button type="button" onClick={() => confirm ? void change(onDelete) : setConfirm(true)}>{confirm ? 'Confirm delete' : 'Delete'}</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </dialog>
}

function StandardEntryEditor({ entry, editTime, date, categoryId, onClose, onSave, onDuplicate, onDelete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const busy = useRef(false)
  const categories = useCategories() ?? []
  const [selectedCategory, setSelectedCategory] = useState(entry?.categoryId ?? categoryId)
  const customFields = categories.find(({ id }) => id === selectedCategory)?.fields ?? []
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function run(action: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    setError('')
    try {
      await action()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The entry could not be changed.')
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  const numericFields = Object.entries(entry?.values ?? {}).filter(([id, value]) =>
    id !== durationFieldId && typeof value === 'number' && !entry?.ratingScales?.[id] &&
      !customFields.some((field) => field.id === id))
  const originalTime = entry ? format(entry.timestamp, 'HH:mm:ss') : ''

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const duration = String(fields.get('duration'))
    const values = { ...entry?.values }
    if (duration === '') delete values[durationFieldId]
    else values[durationFieldId] = Number(duration)

    numericFields.forEach(([id], index) => {
      const value = String(fields.get('value-' + index))
      if (value === '') delete values[id]
      else values[id] = Number(value)
    })
    const units = { ...entry?.units }
    try {
      for (const field of customFields) {
        const raw = String(fields.get('custom-' + field.id) ?? '')
        const previous = entry?.values[field.id]
        if (previous !== undefined && raw === String(previous)) continue
        const value = parseFieldValue(field, raw)
        if (value === undefined) {
          delete values[field.id]
          delete units[field.id]
        } else {
          values[field.id] = value
          const unit = fieldUnit(field)
          if (unit) units[field.id] = unit
          else delete units[field.id]
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Check the custom fields.')
      return
    }
    const time = fields.get('time')
    const observationTime = typeof time === 'string' && time && (String(fields.get('date')) !== entry?.date || (time !== originalTime && time + ':00' !== originalTime))
      ? time : undefined
    void run(() => onSave({
      categoryId: String(fields.get('category')),
      date: String(fields.get('date')),
      title: String(fields.get('title')),
      notes: String(fields.get('notes')),
      values,
      units,
      startedAt: entry?.startedAt,
      endedAt: entry?.endedAt,
    }, entry?.id, observationTime))
  }

  return (
    <dialog
      ref={dialog}
      className="entry-editor"
      aria-labelledby="entry-editor-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy.current) onClose()
      }}
    >
      <form onSubmit={submit}>
        <h2 id="entry-editor-title">{entry ? 'Edit entry' : 'New entry'}</h2>
        <fieldset disabled={saving}>
          <label>Title<input name="title" defaultValue={entry?.title} required /></label>
          <label>Date<input name="date" type="date" defaultValue={entry?.date ?? date} required /></label>
          <label>Category
            <select name="category" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)} required>
              <option value="" disabled>Choose a category</option>
              {categories.map(({ id, path }) => <option key={id} value={id}>{path.join(' / ')}</option>)}
            </select>
          </label>
          <label>Duration (minutes)
            <input name="duration" type="number" inputMode="decimal" min="0" step="any"
              defaultValue={String(entry?.values[durationFieldId] ?? '')} />
          </label>
          {editTime && <label>Local time<input name="time" type="time" step="1" defaultValue={originalTime} /><small>{entry ? null : "Leave blank to use the save time for today, or noon for an earlier date."}</small></label>}
          {customFields.map((field) => {
            const previous = entry?.ratingScales?.[field.id]
            const value = entry?.values[field.id]
            return <div key={field.id}>
              {previous && typeof value === 'number' && <small>Recorded rating {ratingText(previous, value)}</small>}
              <CustomFieldInput field={field} value={value} useDefault={!entry}
                required={Boolean(field.required && entry?.categoryId !== selectedCategory)} />
            </div>
          })}
          {Object.entries(entry?.ratingScales ?? {}).filter(([id]) => !customFields.some((field) => field.id === id)).map(([id, scale]) => {
            const value = entry?.values[id]
            return typeof value === 'number' && <p key={id}>Archived rating {ratingText(scale, value)}</p>
          })}
          {numericFields.map(([id, value], index) => (
            <label key={id}>{id}{entry?.units?.[id] ? ' (' + entry.units[id] + ')' : ''}
              <input name={'value-' + index} type="number" step="any" defaultValue={String(value)} />
            </label>
          ))}
          <label>Notes<textarea name="notes" rows={4} defaultValue={entry?.notes} /></label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {confirmDelete && <p role="status">Permanently delete this entry?</p>}
        <div className="entry-actions">
          {entry && confirmDelete ? (
            <button type="button" disabled={saving} onClick={() => void run(() => onDelete(entry.id))}>Confirm delete</button>
          ) : entry && (
            <>
              <button type="button" disabled={saving} onClick={() => setConfirmDelete(true)}>Delete</button>
              <button type="button" disabled={saving} onClick={() => void run(() => onDuplicate(entry.id))}>Duplicate</button>
            </>
          )}
          <button type="button" disabled={saving} onClick={confirmDelete ? () => setConfirmDelete(false) : onClose}>Cancel</button>
          <button type="submit" disabled={saving || confirmDelete}>Save</button>
        </div>
      </form>
    </dialog>
  )
}

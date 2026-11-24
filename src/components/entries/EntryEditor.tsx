import { useEffect, useRef, useState, type FormEvent } from 'react'
import { durationFieldId, type Entry, type EntryDraft } from '../../core/entries'
import { categories } from '../calendar/categories'

interface Props {
  entry?: Entry
  date: string
  categoryId: string
  onClose: () => void
  onSave: (draft: EntryDraft, id?: string) => Promise<void>
  onDuplicate: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function EntryEditor({ entry, date, categoryId, onClose, onSave, onDuplicate, onDelete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const busy = useRef(false)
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const duration = String(fields.get('duration'))
    const values = { ...entry?.values }
    if (duration === '') delete values[durationFieldId]
    else values[durationFieldId] = Number(duration)

    void run(() => onSave({
      categoryId: String(fields.get('category')),
      date: String(fields.get('date')),
      title: String(fields.get('title')),
      notes: String(fields.get('notes')),
      values,
      startedAt: entry?.startedAt,
      endedAt: entry?.endedAt,
    }, entry?.id))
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
            <select name="category" defaultValue={entry?.categoryId ?? categoryId} required>
              <option value="" disabled>Choose a category</option>
              {categories.map(({ id, path }) => <option key={id} value={id}>{path.join(' / ')}</option>)}
            </select>
          </label>
          <label>Duration (minutes)
            <input name="duration" type="number" inputMode="numeric" min="0" step="1"
              defaultValue={String(entry?.values[durationFieldId] ?? '')} />
          </label>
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

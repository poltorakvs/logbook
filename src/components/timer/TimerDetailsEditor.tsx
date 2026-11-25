import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { TimerDetails } from '../../core/timer'

export function TimerDetailsEditor({ details, onSave, onClose }: {
  details: TimerDetails
  onSave: (details: TimerDetails) => Promise<void>
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current) return
    const fields = new FormData(event.currentTarget)
    saving.current = true
    setBusy(true)
    setError('')
    try {
      await onSave({ title: String(fields.get('title')), notes: String(fields.get('notes')) })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save timer details.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="entry-editor" aria-labelledby={headingId} onCancel={(event) => {
      event.preventDefault()
      if (!saving.current) onClose()
    }}>
      <form onSubmit={(event) => void submit(event)}>
        <h2 id={headingId}>Edit timer</h2>
        <fieldset disabled={busy}>
          <label>Title <input name="title" defaultValue={details.title} placeholder="Optional" /></label>
          <label>Notes <textarea name="notes" rows={4} defaultValue={details.notes} /></label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="entry-actions">
          <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy}>Save</button>
        </div>
      </form>
    </dialog>
  )
}

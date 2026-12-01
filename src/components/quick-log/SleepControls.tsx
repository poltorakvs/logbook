import { useState } from 'react'
import type { Entry } from '../../core/entries'
import type { CustomField } from '../../core/fields'
import { sleepDuration, type PendingSleep } from '../../core/sleep'
import { formatDuration } from '../../core/entries'
import { entryRepository } from '../../storage/repository'
import { SleepEditor } from './SleepEditor'

export function SleepControls({ categoryId, fields, pending, latest, onLogged, offerDetails }: {
  categoryId: string
  fields: CustomField[]
  pending?: PendingSleep
  latest?: Entry
  onLogged: (entry: Entry) => void
  offerDetails?: boolean
}) {
  const [editor, setEditor] = useState<{ entry?: Entry }>()
  const [busy, setBusy] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState('')
  const duration = latest?.sleep && sleepDuration(latest.sleep)

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update sleep.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="sleep-controls">
    {pending && <p>Bedtime recorded at {pending.bed.local.slice(11, 16)}</p>}
    {!pending && duration && <p>{formatDuration(duration.estimate ?? duration.timeInBed)} {duration.estimate === undefined ? 'in bed' : 'recorded sleep'}</p>}
    <div className="quick-controls">
      <button className="today-button" disabled={busy || Boolean(editor)} onClick={() => {
        const now = new Date()
        void run(async () => {
          if (!pending) await entryRepository.startSleep(categoryId, now)
          else {
            const entry = await entryRepository.saveSleep(categoryId, undefined, {}, '', { finishPending: true, now })
            onLogged(entry)
            if (offerDetails) setEditor({ entry })
          }
        })
      }}>{pending ? 'Woke up now' : 'Going to bed now'}</button>
      <button className="today-button" disabled={busy} onClick={() => setEditor({})}>Record manually</button>
      {latest && <button className="today-button" disabled={busy} onClick={() => setEditor({ entry: latest })}>Edit latest</button>}
      {pending && !editor && <button className="today-button" disabled={busy} onClick={() => setDiscarding(true)}>Discard bedtime</button>}
      {pending && discarding && <>
        <button className="today-button" disabled={busy} onClick={() => void run(async () => {
          await entryRepository.discardSleep(categoryId)
          setDiscarding(false)
        })}>Confirm discard</button>
        <button className="today-button" disabled={busy} onClick={() => setDiscarding(false)}>Cancel</button>
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    {editor && <SleepEditor key={editor.entry?.id ?? 'new'} categoryId={categoryId} fields={fields}
      pending={pending} entry={editor.entry} onClose={() => setEditor(undefined)}
      onSaved={(entry) => { if (!editor.entry) onLogged(entry) }} />}
  </div>
}

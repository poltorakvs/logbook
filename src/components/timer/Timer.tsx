import { useRef, useState, type FormEvent } from 'react'
import { format, parseISO } from 'date-fns'
import { Pause, Play, Square, Trash2 } from 'lucide-react'
import type { FieldValue } from '../../core/entries'
import { parseFieldValue } from '../../core/fields'
import type { ActiveTimer } from '../../core/timer'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { CustomFieldInput } from '../entries/CustomFieldInput'
import { TimerClock } from './TimerClock'
import { TimerDetailsEditor } from './TimerDetailsEditor'

export function Timer({ timers, loadError, onRetry }: {
  timers: ActiveTimer[] | undefined
  loadError: boolean
  onRetry: () => void
}) {
  const categories = useCategories()
  const [status, setStatus] = useState('')
  return (
    <main className="content">
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Timer</h1></div>
        <a className="today-button activity-link" href="#settings/timer-history">Timer history</a>
      </header>
      {loadError && <p className="empty" role="alert">Could not load timers.{' '}
        <button className="today-button" onClick={onRetry}>Retry</button>
      </p>}
      {!loadError && timers === undefined && <p role="status">Loading timers…</p>}
      {categories === null && <p role="alert">Could not load categories.</p>}
      <div className="timer-sessions">
        {timers?.map((timer) => (
          <TimerSession key={timer.id} timer={timer}
            category={categories?.find(({ id }) => id === timer.categoryId)}
            categoriesReady={Boolean(categories)} onStatus={setStatus} />
        ))}
      </div>
      {timers && <StartTimer categories={categories} />}
      <p role="status">{status}</p>
    </main>
  )
}

function StartTimer({ categories }: { categories: ReturnType<typeof useCategories> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const element = event.currentTarget
    const form = new FormData(element)
    setBusy(true)
    setError('')
    try {
      await entryRepository.startTimer(String(form.get('category')), {
        title: String(form.get('title')), notes: String(form.get('notes')),
      })
      element.reset()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start the timer.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="timer-form" onSubmit={(event) => void start(event)}>
      <fieldset disabled={busy}>
        <label>Category
          <select name="category" defaultValue="" required>
            <option value="" disabled>Choose a category</option>
            {categories?.map(({ id, path }) => <option key={id} value={id}>{path.join(' / ')}</option>)}
          </select>
        </label>
        <label>Title <input name="title" placeholder="Optional" /></label>
        <label>Notes <textarea name="notes" rows={4} /></label>
        <div className="timer-actions">
          <button className="today-button" disabled={!categories?.length}>Start timer</button>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

function TimerSession({ timer, category, categoriesReady, onStatus }: {
  timer: ActiveTimer
  category?: NonNullable<ReturnType<typeof useCategories>>[number]
  categoriesReady: boolean
  onStatus: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [review, setReview] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [editing, setEditing] = useState(false)
  const fields = category?.fields ?? []
  const paused = timer.resumedAt === null
  const reviewing = paused && review

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The timer could not be updated.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  function finish(event: FormEvent<HTMLFormElement>, defaultSeconds: number) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void run(async () => {
      const values: Record<string, FieldValue> = Object.create(null)
      for (const field of fields) {
        const value = parseFieldValue(field, String(form.get('custom-' + field.id) ?? ''))
        if (value !== undefined) values[field.id] = value
      }
      const seconds = Number(form.get('duration'))
      const entry = await entryRepository.finishTimer(timer.id, values, seconds === defaultSeconds ? undefined : seconds)
      onStatus(`${entry.title} logged on ${format(parseISO(entry.date), 'MMMM d, yyyy')}.`)
    })
  }

  return (
    <article aria-label={timer.title.trim() || category?.name || 'Timed session'}>
      <div className="timer-readout">
        {timer.title.trim() && <h2>{timer.title.trim()}</h2>}
        <p>{paused ? 'Paused' : 'Running'} · {category?.path.join(' / ') ?? 'Timed session'}</p>
        <TimerClock timer={timer} />
        <p>Started {format(parseISO(timer.date), 'MMM d, yyyy')} at {format(timer.startedAt, 'HH:mm')}</p>
        {timer.notes && <p className="entry-notes">{timer.notes}</p>}
        {!reviewing && !discarding && (
          <div className="timer-actions timer-session-actions">
            <button className="today-button timer-icon" disabled={busy} aria-label={paused ? 'Resume' : 'Pause'}
              title={paused ? 'Resume' : 'Pause'} onClick={() => void run(async () => {
                await entryRepository.changeTimer(timer.id, { type: paused ? 'resume' : 'pause' })
              })}>
              {paused ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}
            </button>
            <button className="today-button timer-icon" disabled={busy} aria-label="Finish" title="Finish"
              onClick={() => void run(async () => {
                await entryRepository.changeTimer(timer.id, { type: 'pause' })
                setReview(true)
              })}><Square size={18} aria-hidden="true" /></button>
            <button className="today-button timer-icon" disabled={busy} aria-label="Discard" title="Discard"
              onClick={() => setDiscarding(true)}><Trash2 size={20} aria-hidden="true" /></button>
            <button className="today-button" disabled={busy} onClick={() => setEditing(true)}>Edit</button>
          </div>
        )}
      </div>
      {reviewing && (
        <form className="timer-form" onSubmit={(event) => finish(event, Math.floor(timer.accumulatedMs / 1000))}>
          <fieldset disabled={busy}>
            <h2>Finish session</h2>
            <label>Duration (seconds)
              <input name="duration" type="number" inputMode="numeric" min="0" step="1"
                defaultValue={Math.floor(timer.accumulatedMs / 1000)} required />
            </label>
            {fields.map((field) => <CustomFieldInput key={field.id} field={field}
              value={timer.values?.[field.id]} required={Boolean(field.required)} />)}
            <div className="timer-actions">
              <button className="today-button" type="button" onClick={() => setReview(false)}>Back</button>
              <button className="today-button" type="submit" disabled={!categoriesReady}>Save session</button>
            </div>
          </fieldset>
        </form>
      )}
      {discarding && (
        <div className="timer-actions">
          <p role="status">Discard this session?</p>
          <button className="today-button" disabled={busy} onClick={() => setDiscarding(false)}>Keep session</button>
          <button className="today-button" disabled={busy} onClick={() => void run(async () => {
            await entryRepository.discardTimer(timer.id)
            onStatus('Session discarded.')
          })}>Confirm discard</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      {editing && (
        <TimerDetailsEditor details={timer} onClose={() => setEditing(false)} onSave={async (details) => {
          await entryRepository.changeTimer(timer.id, { type: 'details', details })
          setStatus('Details saved.')
        }} />
      )}
    </article>
  )
}

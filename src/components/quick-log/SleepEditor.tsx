import { useState, type FormEvent } from 'react'
import type { Entry, FieldValue } from '../../core/entries'
import { parseFieldValue, type CustomField } from '../../core/fields'
import { captureSleepMoment, sleepMoment, type PendingSleep, type SleepMoment, type SleepRecord } from '../../core/sleep'
import { entryRepository } from '../../storage/repository'
import { CustomFieldInput } from '../entries/CustomFieldInput'

function MomentInput({ label, name, moment, required }: {
  label: string
  name: string
  moment?: SleepMoment
  required?: boolean
}) {
  return <div className="sleep-moment">
    <label>{label}<input name={name} type="datetime-local" step="0.001" defaultValue={moment?.local} required={required} /></label>
    <label>UTC offset (minutes)<input name={name + '-offset'} type="number" step="1" min="-840" max="840"
      defaultValue={moment?.offset} placeholder="Device time zone" /></label>
  </div>
}

export function SleepEditor({ categoryId, fields, pending, entry, onClose, onSaved }: {
  categoryId: string
  fields: CustomField[]
  pending?: PendingSleep
  entry?: Entry
  onClose: () => void
  onSaved: (entry: Entry) => void
}) {
  const sleep = entry?.sleep
  const [wake] = useState(() => pending ? captureSleepMoment(new Date()) : undefined)
  const [awake, setAwake] = useState<{ key: number; interval?: SleepRecord['awake'][number] }[]>(
    () => sleep?.awake.map((interval, key) => ({ key, interval })) ?? [])
  const [next, setNext] = useState(awake.length)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ratings = fields.filter(({ type }) => type === 'rating')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const moment = (name: string) => {
      const offset = read(name + '-offset')
      return sleepMoment(read(name), offset === '' ? undefined : Number(offset))
    }
    setBusy(true)
    setError('')
    try {
      const values: Record<string, FieldValue> = Object.create(null)
      for (const field of ratings) {
        const value = parseFieldValue(field, read('custom-' + field.id))
        if (value !== undefined) values[field.id] = value
      }
      const result = await entryRepository.saveSleep(categoryId, {
        bed: moment('bed'), wake: moment('wake'), onset: read('onset') ? moment('onset') : undefined,
        awake: awake.map(({ key }) => ({ start: moment('start-' + key), end: moment('end-' + key) })),
        actualMinutes: read('actual') ? Number(read('actual')) : undefined, nap: form.has('nap'),
      }, values, read('notes'), { entryId: entry?.id, finishPending: Boolean(pending && !entry) })
      onSaved(result)
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save sleep.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="quick-details sleep-editor" onSubmit={(event) => void submit(event)}>
    <fieldset disabled={busy}>
      <legend>{entry ? 'Edit sleep' : 'Record sleep'}</legend>
      <MomentInput name="bed" label="Went to bed" moment={sleep?.bed ?? pending?.bed} required />
      <MomentInput name="onset" label="Estimated sleep onset (optional)" moment={sleep?.onset} />
      <MomentInput name="wake" label="Woke up" moment={sleep?.wake ?? wake} required />
      {awake.map(({ key, interval }) => <fieldset key={key}>
        <legend>Awake period</legend>
        <MomentInput name={'start-' + key} label="From" moment={interval?.start} required />
        <MomentInput name={'end-' + key} label="To" moment={interval?.end} required />
        <button type="button" className="today-button" onClick={() => setAwake(awake.filter((row) => row.key !== key))}>Remove</button>
      </fieldset>)}
      <button type="button" className="today-button" onClick={() => {
        setAwake([...awake, { key: next }])
        setNext(next + 1)
      }}>Add awake period</button>
      <label>Actual sleep (minutes, optional)<input name="actual" type="number" min="0" step="any" defaultValue={sleep?.actualMinutes} /></label>
      <label className="shortcut-check"><input name="nap" type="checkbox" defaultChecked={sleep?.nap} />Nap</label>
      {ratings.map((field) => <CustomFieldInput key={field.id} field={field} value={entry?.values[field.id]} useDefault={!entry} required={false} />)}
      <label>Notes<textarea name="notes" rows={2} defaultValue={entry?.notes} /></label>
      <div className="quick-controls">
        <button type="button" className="today-button" onClick={onClose}>Cancel</button>
        <button className="today-button">Save sleep</button>
      </div>
      <small>The night date is the local date you went to bed. To enter a time in another zone or resolve a repeated clock hour, enter that event’s offset from UTC in minutes.</small>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>
}

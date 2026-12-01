import { useState, type FormEvent } from 'react'
import { quickActions, type ActionInput, type Shortcut } from '../../core/quickActions'
import type { CustomField } from '../../core/fields'
import { ratingColor, ratingText, ratingValues } from '../../core/ratings'
import { RatingInput } from '../entries/RatingInput'

export function ActionControls({ shortcut, field, onLog }: {
  shortcut: Shortcut
  field?: CustomField
  onLog: (input: ActionInput) => Promise<boolean>
}) {
  const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
  const [value, setValue] = useState('')
  const [ratingVersion, setRatingVersion] = useState(0)
  if (!action) return <p>Action unavailable</p>
  const control = action.control
  const scale = control === 'scale' && field?.type === 'rating' ? field.rating : undefined
  const amounts = scale ? ratingValues(scale) : shortcut.amounts

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submitted = value
    if (await onLog(control === 'number' ? Number(submitted) : submitted)) {
      setValue((current) => current === submitted ? '' : current)
    }
  }

  if (control === 'boolean') return (
    <>
      <button className="today-button" onClick={() => void onLog(true)}>Done</button>
      <button className="today-button" onClick={() => void onLog(false)}>Not done</button>
    </>
  )
  if (scale && (scale.style !== 'buttons' || amounts.length > 12)) return (
    <form className="quick-details" onSubmit={(event) => {
      event.preventDefault()
      const selected = new FormData(event.currentTarget).get('rating')
      if (selected !== null && selected !== '') void onLog(Number(selected)).then((saved) => {
        if (saved) setRatingVersion((version) => version + 1)
      })
    }}>
      <RatingInput key={ratingVersion} name="rating" label={field?.name ?? shortcut.name}
        scale={scale} initial={String(scale.defaultValue ?? '')} required />
      <button className="today-button">Log</button>
    </form>
  )
  return (
    <>
      {control !== 'text' && amounts.map((amount) => (
        <button key={amount} className="today-button" style={{ borderColor: scale && ratingColor(scale, amount) }}
          onClick={() => void onLog(amount)}>
          {control === 'increments' && amount > 0 ? '+' : ''}{scale ? ratingText(scale, amount) : amount} {shortcut.unit}
        </button>
      ))}
      {(control === 'number' || control === 'text') && (
        <form className="quick-controls quick-input" onSubmit={(event) => void submit(event)}>
          <input aria-label={shortcut.name} placeholder={control === 'number' ? shortcut.unit || 'Value' : 'Write a note'}
            type={control === 'number' ? 'number' : 'text'} step="any" required
            value={value} onChange={(event) => setValue(event.target.value)} />
          <button className="today-button" disabled={!value.trim()}>Log</button>
        </form>
      )}
    </>
  )
}

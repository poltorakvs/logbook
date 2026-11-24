import { useState, type FormEvent } from 'react'
import { quickActions, type ActionInput, type Shortcut } from '../../core/quickActions'

export function ActionControls({ shortcut, onLog }: { shortcut: Shortcut; onLog: (input: ActionInput) => Promise<boolean> }) {
  const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
  const [value, setValue] = useState('')
  if (!action) return <p>Action unavailable</p>
  const control = action.control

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
  return (
    <>
      {control !== 'text' && shortcut.amounts.map((amount) => (
        <button key={amount} className="today-button" onClick={() => void onLog(amount)}>
          {control === 'increments' && amount > 0 ? '+' : ''}{amount} {shortcut.unit}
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

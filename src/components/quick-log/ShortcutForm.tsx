import { useState, type FormEvent } from 'react'
import { newEntryId } from '../../core/entries'
import { quickActions, type Shortcut } from '../../core/quickActions'
import { categories } from '../calendar/categories'

export function ShortcutForm({ shortcut, order, onSave, onCancel }: {
  shortcut?: Shortcut
  order: number
  onSave: (shortcut: Shortcut) => Promise<void>
  onCancel: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '').trim()
    const amounts = [...new Set(read('amounts').split(',').map(Number))]
    if (!read('name') || !read('fieldId') || amounts.some((amount) => !Number.isFinite(amount) || !amount)) {
      setError('Enter a name, a field ID and nonzero increments separated by commas.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({
        id: shortcut?.id ?? newEntryId(),
        order: shortcut?.order ?? order,
        categoryId: read('category'),
        name: read('name'),
        icon: read('icon'),
        color: read('color'),
        group: read('group'),
        compact: fields.has('compact'),
        actionId: read('action'),
        fieldId: read('fieldId'),
        unit: read('unit'),
        amounts,
        target: read('target') ? Number(read('target')) : undefined,
      })
    } catch {
      setError('Could not save the shortcut.')
      setSaving(false)
    }
  }

  return (
    <form className="shortcut-form" onSubmit={(event) => void submit(event)}>
      <h2>{shortcut ? 'Edit shortcut' : 'New shortcut'}</h2>
      <fieldset disabled={saving}>
        <label>Name<input name="name" required defaultValue={shortcut?.name} /></label>
        <label>Category<select name="category" defaultValue={shortcut?.categoryId}>
          {categories.map(({ id, path }) => <option key={id} value={id}>{path.join(' / ')}</option>)}
        </select></label>
        <label>Action<select name="action" defaultValue={shortcut?.actionId}>
          {Object.entries(quickActions).map(([id, action]) => <option key={id} value={id}>{action.label}</option>)}
        </select></label>
        <label>Field ID<input name="fieldId" required defaultValue={shortcut?.fieldId ?? 'quantity'} /></label>
        <label>Increments<input name="amounts" required defaultValue={shortcut?.amounts.join(', ') ?? '1'} /></label>
        <label>Unit<input name="unit" defaultValue={shortcut?.unit} /></label>
        <label>Daily target or limit<input name="target" type="number" step="any" defaultValue={shortcut?.target} /></label>
        <label>Icon<input name="icon" maxLength={12} defaultValue={shortcut?.icon} /></label>
        <label>Color<input name="color" type="color" defaultValue={shortcut?.color ?? '#5eead4'} /></label>
        <label>Group<input name="group" defaultValue={shortcut?.group} /></label>
        <label className="shortcut-check"><input name="compact" type="checkbox" defaultChecked={shortcut?.compact} />Compact card</label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="quick-controls">
        <button type="button" className="today-button" disabled={saving} onClick={onCancel}>Cancel</button>
        <button className="today-button" disabled={saving}>Save shortcut</button>
      </div>
    </form>
  )
}

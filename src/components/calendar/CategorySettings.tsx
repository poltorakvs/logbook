import { useState, type FormEvent } from 'react'
import { newEntryId } from '../../core/entries'
import { entryRepository } from '../../storage/repository'
import type { CategoryOption } from './categories'
import { useCategories } from './useCategories'

export function CategorySettings() {
  const categories = useCategories()
  const [editing, setEditing] = useState<CategoryOption | 'new' | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent<HTMLFormElement>, item?: CategoryOption) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    const fields = new FormData(event.currentTarget)
    const read = (key: string) => String(fields.get(key) ?? '').trim()
    try {
      await entryRepository.saveCategory({
        id: item?.id ?? newEntryId(),
        name: read('name'),
        parentId: read('parent') || null,
        color: read('color'),
        icon: read('icon'),
        description: read('description'),
        inheritColor: fields.has('inherit'),
      })
      setEditing(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the category.')
    } finally {
      setSaving(false)
    }
  }

  const item = editing === 'new' ? undefined : editing ?? undefined
  return (
    <main className="content quick-log">
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Categories</h1></div>
        <button className="today-button" disabled={!categories || saving} onClick={() => { setError(''); setEditing('new') }}>Add category</button>
      </header>
      {categories === undefined && <p role="status">Loading categories…</p>}
      {categories === null && <p role="alert">Could not load categories.</p>}
      {editing && <form className="shortcut-form" key={item?.id ?? 'new'} onSubmit={(event) => void save(event, item)}>
        <h2>{item ? 'Edit category' : 'New category'}</h2>
        <fieldset disabled={saving}>
          <label>Name<input name="name" required defaultValue={item?.name} /></label>
          <label>Parent<select name="parent" defaultValue={item?.parentId ?? ''}>
            <option value="">None (top level)</option>
            {categories?.filter((category) => !item || !category.lineage.includes(item.id)).map((category) =>
              <option key={category.id} value={category.id}>{category.path.join(' / ')}</option>)}
          </select></label>
          <label>Color<input name="color" type="color" defaultValue={item?.ownColor ?? '#5eead4'} /></label>
          <label>Icon<input name="icon" maxLength={12} defaultValue={item?.icon} /></label>
          <label>Description<input name="description" defaultValue={item?.description} /></label>
          <label className="shortcut-check"><input name="inherit" type="checkbox" defaultChecked={item?.inheritColor} /> Inherit parent color</label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="quick-controls">
          <button className="today-button" type="button" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
          <button className="today-button" disabled={saving}>Save category</button>
        </div>
      </form>}
      {categories?.map((category) => (
        <article className="quick-recent-row" key={category.id}>
          <div><strong style={{ color: category.color }}>{category.icon} {category.path.join(' / ')}</strong>
            {category.description && <small>{category.description}</small>}
          </div>
          <button className="today-button" disabled={saving} onClick={() => { setError(''); setEditing(category) }}>Edit</button>
        </article>
      ))}
    </main>
  )
}

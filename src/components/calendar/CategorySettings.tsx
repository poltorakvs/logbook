import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, BarChart3, ChevronDown, ChevronRight } from 'lucide-react'
import { newEntryId } from '../../core/entries'
import { entryRepository } from '../../storage/repository'
import type { CategoryOption } from './categories'
import { SettingsBack } from '../settings/SettingsBack'
import { FieldDefinitions } from './FieldDefinitions'
import type { CustomField } from '../../core/fields'
import { useCategories } from './useCategories'

export function CategorySettings() {
  const categories = useCategories()
  const [reordering, setReordering] = useState(false)
  const [moveError, setMoveError] = useState('')
  const [fieldDefinitions, setFields] = useState<CustomField[]>([])
  const [editing, setEditing] = useState<CategoryOption | 'new' | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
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
        fields: fieldDefinitions,
        inheritColor: fields.has('inherit'),
      })
      const parent = categories?.find(({ id }) => id === read('parent'))
      if (parent) setExpanded((previous) => new Set([...previous, ...parent.lineage]))
      setEditing(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the category.')
    } finally {
      setSaving(false)
    }
  }

  const item = editing === 'new' ? undefined : editing ?? undefined
  const editor = editing && (
    <form className="shortcut-form" key={item?.id ?? 'new'} onSubmit={(event) => void save(event, item)}>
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
      <fieldset disabled={saving}><FieldDefinitions fields={fieldDefinitions} onChange={setFields} /></fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="quick-controls">
        <button className="today-button" type="button" disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
        <button className="today-button" disabled={saving}>Save category</button>
      </div>
    </form>
  )

  const childrenByParent = new Map<string | null, CategoryOption[]>()
  for (const category of categories ?? []) {
    const siblings = childrenByParent.get(category.parentId) ?? []
    siblings.push(category)
    childrenByParent.set(category.parentId, siblings)
  }

  function toggle(id: string) {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function move(id: string, direction: -1 | 1) {
    setSaving(true)
    setMoveError('')
    try {
      await entryRepository.moveCategory(id, direction)
    } catch {
      setMoveError('Could not reorder this category.')
    } finally {
      setSaving(false)
    }
  }

  function renderBranch(parentId: string | null, hidden = false): ReactNode {
    return (
      <ul className="category-branch" hidden={hidden}>
        {childrenByParent.get(parentId)?.map((category, index, siblings) => {
          const hasChildren = childrenByParent.has(category.id)
          const open = expanded.has(category.id)
          const Chevron = open ? ChevronDown : ChevronRight
          return (
            <li key={category.id}>
              <div className="quick-recent-row">
                <div>
                  <strong style={{ color: category.color }}>{category.icon} {category.name}</strong>
                  {category.description && <small>{category.description}</small>}
                </div>
                <div className="category-row-actions">
                  {!reordering && <a className="today-button activity-link category-expand"
                    href={'#analytics/?category=' + encodeURIComponent(category.id)}
                    aria-label={'Analytics for ' + category.name} title="Analytics"><BarChart3 size={18} aria-hidden="true" /></a>}
                  {hasChildren && (
                    <button className="today-button category-expand" type="button" aria-expanded={open}
                      aria-label={(open ? 'Collapse ' : 'Expand ') + category.name}
                      onClick={() => toggle(category.id)}>
                      <Chevron size={18} aria-hidden="true" />
                    </button>
                  )}
                  {reordering ? (
                    <>
                      <button className="today-button category-expand" type="button" disabled={saving || index === 0}
                        aria-label={'Move ' + category.name + ' up'} onClick={() => void move(category.id, -1)}>
                        <ArrowUp size={18} aria-hidden="true" />
                      </button>
                      <button className="today-button category-expand" type="button" disabled={saving || index === siblings.length - 1}
                        aria-label={'Move ' + category.name + ' down'} onClick={() => void move(category.id, 1)}>
                        <ArrowDown size={18} aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <button className="today-button" disabled={saving} aria-label={'Edit ' + category.name}
                      onClick={() => { setError(''); setFields(category.fields ?? []); setEditing(category) }}>Edit</button>
                  )}
                </div>
              </div>
              {item?.id === category.id && editor}
              {hasChildren && renderBranch(category.id, !open)}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <main className="content quick-log">
      <SettingsBack />
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Categories</h1></div>
        <button className="today-button" disabled={!categories || saving || reordering} onClick={() => { setError(''); setFields([]); setEditing('new') }}>Add category</button>
      </header>
      {categories === undefined && <p role="status">Loading categories…</p>}
      {categories === null && <p role="alert">Could not load categories.</p>}
      {categories && !editing && (
        <button className="today-button" type="button" disabled={saving}
          onClick={() => { setMoveError(''); setReordering(!reordering) }}>
          {reordering ? 'Done' : 'Reorder categories'}
        </button>
      )}
      {moveError && <p role="alert">{moveError}</p>}
      {editing === 'new' && editor}
      {categories && renderBranch(null)}
    </main>
  )
}

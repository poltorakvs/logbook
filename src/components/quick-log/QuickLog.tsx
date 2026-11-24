import { useEffect, useState } from 'react'
import { format, formatDistance } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Entry } from '../../core/entries'
import { quickActions, type ActionInput, type Shortcut } from '../../core/quickActions'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { EntryEditor } from '../entries/EntryEditor'
import { ActionControls } from './ActionControls'
import { ShortcutForm } from './ShortcutForm'

export function QuickLog() {
  const categories = useCategories() ?? []
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Shortcut | 'new' | null>(null)
  const [entryEditor, setEntryEditor] = useState<Entry | null>(null)
  const [undo, setUndo] = useState<Entry[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => new Date())
  const data = useLiveQuery(async () => {
    try {
      const [shortcuts, entries] = await Promise.all([entryRepository.shortcuts(), entryRepository.list()])
      return { shortcuts: shortcuts.sort((a, b) => a.order - b.order), entries }
    } catch {
      return null
    }
  })

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!undo.length) return
    const timeout = window.setTimeout(() => setUndo([]), 12_000)
    return () => window.clearTimeout(timeout)
  }, [undo])

  async function change(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch {
      setError('Could not save this change to local storage.')
    }
  }

  async function log(shortcut: Shortcut, input: ActionInput) {
    const timestamp = new Date()
    setError('')
    try {
      const entry = await entryRepository.logShortcut(shortcut, input, timestamp)
      setUndo((previous) => [...previous, entry])
      setNow(new Date())
      setMessage('Logged ' + shortcut.name)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not log this observation.')
      return false
    }
  }

  const shortcuts = data?.shortcuts ?? []
  const entries = data?.entries ?? []
  const today = format(now, 'yyyy-MM-dd')
  const recent = [...entries].sort((a, b) => b.timestamp - a.timestamp).slice(0, 8)
  const latestUndo = undo.at(-1)

  return (
    <main className="content quick-log">
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Quick Log</h1></div>
        <button className="today-button" disabled={!data} onClick={() => {
          setEditing(!editing)
          setForm(null)
        }}>{editing ? 'Done' : 'Edit'}</button>
      </header>
      {data === undefined && <p role="status">Loading shortcuts…</p>}
      {data === null && <p role="alert">Could not open local storage.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="quick-feedback" aria-live="polite">
        {message}
        {latestUndo && <button className="today-button" onClick={() => void change(async () => {
          await entryRepository.remove(latestUndo.id)
          setUndo((previous) => previous.filter(({ id }) => id !== latestUndo.id))
          setMessage('Undid ' + latestUndo.title)
        })}>Undo {latestUndo.title}</button>}
      </div>
      {data && (editing || shortcuts.length === 0) && !form && (
        <button className="today-button" onClick={() => { setEditing(true); setForm('new') }}>Add shortcut</button>
      )}
      {form && <ShortcutForm
        key={form === 'new' ? form : form.id}
        shortcut={form === 'new' ? undefined : form}
        order={(shortcuts.at(-1)?.order ?? 0) + 1}
        onCancel={() => setForm(null)}
        onSave={async (value) => { await entryRepository.saveShortcut(value); setForm(null) }}
      />}
      {[...new Set(shortcuts.map(({ group }) => group))].map((group) => (
        <section className="shortcut-group" key={group} aria-label={group || 'Ungrouped shortcuts'}>
          {group && <h2>{group}</h2>}
          <div className="shortcut-grid">
            {shortcuts.filter((shortcut) => shortcut.group === group).map((shortcut, index, groupShortcuts) => {
              const category = categories.find(({ id }) => id === shortcut.categoryId)
              const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
              const observations = entries.filter((entry) => entry.categoryId === shortcut.categoryId && Object.hasOwn(entry.values, shortcut.fieldId)
                && (entry.units?.[shortcut.fieldId] ?? '') === shortcut.unit)
              const last = observations.reduce<Entry | undefined>((latest, entry) => !latest || entry.timestamp > latest.timestamp ? entry : latest, undefined)
              const total = action?.total?.(shortcut, observations.filter((entry) => entry.date === today))
              return (
                <article className="shortcut-card" data-compact={shortcut.compact} key={shortcut.id}>
                  <h3 style={{ color: shortcut.color }}>{shortcut.icon} {shortcut.name}</h3>
                  <small>{category?.path.join(' / ') ?? 'Unknown category'}</small>
                  {total !== undefined && <p><strong>{total}</strong> {shortcut.unit} today {shortcut.target !== undefined && '/ ' + shortcut.target}</p>}
                  {total === undefined && last && <p>Latest: {String(last.values[shortcut.fieldId])} {shortcut.unit}</p>}
                  {!shortcut.compact && last && <small>Last logged {formatDistance(last.timestamp, now, { addSuffix: true })}</small>}
                  <div className="quick-controls">
                    {editing ? <>
                      <button className="today-button" onClick={() => setForm(shortcut)}>Configure</button>
                      {[-1, 1].map((offset) => <button key={offset} className="today-button" disabled={!groupShortcuts[index + offset]}
                        onClick={() => void change(() => entryRepository.reorderShortcuts(shortcut.id, groupShortcuts[index + offset].id))}>
                        {offset < 0 ? 'Move up' : 'Move down'}
                      </button>)}
                      <button className="today-button" onClick={() => void change(() => entryRepository.removeShortcut(shortcut.id))}>Remove shortcut</button>
                    </> : <ActionControls shortcut={shortcut} onLog={(input) => log(shortcut, input)} />}
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ))}
      <section className="quick-recent" aria-labelledby="recent-title">
        <h2 id="recent-title">Recent activity</h2>
        {data && recent.length === 0 && <p className="empty">No observations yet.</p>}
        {recent.map((entry) => {
          const category = categories.find(({ id }) => id === entry.categoryId)
          return <article key={entry.id} className="quick-recent-row">
            <div>
              <strong>{entry.title}</strong>
              <small>{category?.path.join(' / ')} · {format(entry.timestamp, 'MMM d, HH:mm:ss')}</small>
              {Object.entries(entry.values).map(([id, value]) => {
                const unit = entry.units?.[id] ?? (id === 'duration-minutes' ? 'min' : '')
                return <small key={id}>{id}: {String(value)} {unit}</small>
              })}
              {entry.notes && <p className="entry-notes">{entry.notes}</p>}
            </div>
            <button className="today-button" onClick={() => setEntryEditor(entry)}>Edit</button>
          </article>
        })}
      </section>
      {entryEditor && <EntryEditor
        entry={entryEditor} editTime date={entryEditor.date} categoryId={entryEditor.categoryId}
        onClose={() => setEntryEditor(null)}
        onSave={async (draft, id, time) => { await entryRepository.save(draft, id, time) }}
        onDuplicate={async (id) => { await entryRepository.duplicate(id) }}
        onDelete={(id) => entryRepository.remove(id)}
      />}
    </main>
  )
}

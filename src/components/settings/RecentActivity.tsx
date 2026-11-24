import { useState } from 'react'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { durationFieldId, type Entry } from '../../core/entries'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { EntryEditor } from '../entries/EntryEditor'
import { SettingsBack } from './SettingsBack'

export function RecentActivity() {
  const categories = useCategories() ?? []
  const [entryEditor, setEntryEditor] = useState<Entry | null>(null)
  const data = useLiveQuery(() => entryRepository.list().catch(() => null))
  const recent = [...(data ?? [])].sort((a, b) => b.timestamp - a.timestamp).slice(0, 8)

  return (
    <main className="content quick-log">
      <SettingsBack />
      <header className="page-header"><h1 id="settings-title">Recent Activity</h1></header>
      {data === undefined && <p role="status">Loading activity…</p>}
      {data === null && <p role="alert">Could not load recent activity.</p>}
      <section className="quick-recent" aria-labelledby="settings-title">

        {data && recent.length === 0 && <p className="empty">No observations yet.</p>}
        {recent.map((entry) => {
          const category = categories.find(({ id }) => id === entry.categoryId)
          return <article key={entry.id} className="quick-recent-row">
            <div>
              <strong>{entry.title}</strong>
              <small>{category?.path.join(' / ')} · {format(entry.timestamp, 'MMM d, HH:mm:ss')}</small>
              {Object.entries(entry.values).map(([id, value]) => {
                const unit = entry.units?.[id] ?? (id === durationFieldId ? 'min' : '')
                return <small key={id}>{category?.fields?.find((field) => field.id === id)?.name ?? id}: {String(value)} {unit}</small>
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

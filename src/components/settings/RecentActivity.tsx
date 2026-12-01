import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { durationFieldId, formatDuration, type Entry } from '../../core/entries'
import { activityLabels, activityType, filterActivity } from '../../core/activity'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { EntryEditor } from '../entries/EntryEditor'
import { TimerDetailsEditor } from '../timer/TimerDetailsEditor'
import { SettingsBack } from './SettingsBack'
import { ratingText } from '../../core/ratings'

const pageSize = 8

export function RecentActivity({ timersOnly = false }: { timersOnly?: boolean }) {
  const categories = useCategories() ?? []
  const [entryEditor, setEntryEditor] = useState<Entry | null>(null)
  const [types, setTypes] = useState(() => new Set(timersOnly ? ['timer'] : activityLabels.keys()))
  const [showTypes, setShowTypes] = useState(false)
  const [showDates, setShowDates] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const data = useLiveQuery(() => entryRepository.list().catch(() => null))
  const invalidRange = Boolean(from && to && from > to)
  const recent = invalidRange ? [] : filterActivity(data ?? [], types, from, to)
  const editingTimer = entryEditor && activityType(entryEditor) === 'timer'

  return (
    <main className="content quick-log">
      <SettingsBack />
      <header className="page-header"><h1 id="settings-title">{timersOnly ? 'Timer History' : 'Recent Activity'}</h1></header>
      <div className="activity-filters">
        {!timersOnly && <fieldset>
          <legend>Activity types</legend>
          <div className="activity-filter-options">
            <button className="today-button" aria-expanded={showTypes} aria-controls="activity-type-choices"
              onClick={() => setShowTypes((open) => !open)}>Select</button>
            <button className="today-button" disabled={types.size === activityLabels.size}
              onClick={() => setTypes(new Set(activityLabels.keys()))}>Select all</button>
            <button className="today-button" disabled={!types.size}
              onClick={() => setTypes(new Set())}>Select none</button>
          </div>
          <div id="activity-type-choices" hidden={!showTypes}>
            <div className="activity-filter-options">
              {[...activityLabels].map(([id, label]) => (
                <label key={id}>
                  <input type="checkbox" checked={types.has(id)} onChange={(event) => {
                    const next = new Set(types)
                    if (event.target.checked) next.add(id)
                    else next.delete(id)
                    setTypes(next)
                  }} />{label}
                </label>
              ))}
            </div>
          </div>
        </fieldset>}
        <fieldset>
          <legend>Date range</legend>
          <button className="today-button" aria-expanded={showDates} aria-controls="activity-date-choices"
            onClick={() => setShowDates((open) => !open)}>{showDates ? 'Hide date range' : 'Show date range'}</button>
          {!showDates && (from || to) && (
            <p>{from && `From ${from}`}{from && to && ' · '}{to && `Through ${to}`}</p>
          )}
          <div id="activity-date-choices" hidden={!showDates}>
            <div className="activity-filter-dates">
              <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
              <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
              {(from || to) && <button className="today-button" onClick={() => { setFrom(''); setTo('') }}>Clear dates</button>}
            </div>
          </div>
          {invalidRange && <p role="alert">The end date must be on or after the start date.</p>}
        </fieldset>
      </div>
      {data === undefined && <p role="status">Loading activity…</p>}
      {data === null && <p role="alert">Could not load recent activity.</p>}
      <section className="quick-recent" aria-labelledby="settings-title">

        {data && !invalidRange && recent.length === 0 && <p className="empty">
          {types.size ? 'No activity matches these filters.' : 'Select an activity type to see results.'}
        </p>}
        {recent.slice(0, limit).map((entry) => {
          const category = categories.find(({ id }) => id === entry.categoryId)
          return <article key={entry.id} className="quick-recent-row">
            <div>
              <strong>{entry.title}</strong>
              <small>{activityLabels.get(activityType(entry))}{category && ' · ' + category.path.join(' / ')}</small>
              <small>{format(parseISO(entry.date), 'MMM d, yyyy')} · {format(entry.timestamp, 'HH:mm:ss')}</small>
              {Object.entries(entry.values).map(([id, value]) => {
                if (id === durationFieldId) return <small key={id}>Duration · {formatDuration(value)}</small>
                const unit = entry.units?.[id] ?? ''
                const scale = entry.ratingScales?.[id]
                return <small key={id}>{category?.fields?.find((field) => field.id === id)?.name ?? id}: {
                  scale && typeof value === 'number' ? ratingText(scale, value) : String(value)
                } {unit}</small>
              })}
              {entry.notes && <p className="entry-notes">{entry.notes}</p>}
            </div>
            <button className="today-button" onClick={() => setEntryEditor(entry)}>Edit</button>
          </article>
        })}
        {recent.length > limit && (
          <button className="today-button" onClick={() => setLimit(limit + pageSize)}>Show more</button>
        )}
      </section>
      {entryEditor && editingTimer && (
        <TimerDetailsEditor details={entryEditor} onClose={() => setEntryEditor(null)}
          onSave={(details) => entryRepository.editFinishedTimer(entryEditor.id, details)} />
      )}
      {entryEditor && !editingTimer && <EntryEditor
        entry={entryEditor} editTime date={entryEditor.date} categoryId={entryEditor.categoryId}
        onClose={() => setEntryEditor(null)}
        onSave={async (draft, id, time) => { await entryRepository.save(draft, id, time) }}
        onDuplicate={async (id) => { await entryRepository.duplicate(id) }}
        onDelete={(id) => entryRepository.remove(id)}
      />}
    </main>
  )
}

import { useEffect, useState } from 'react'
import { addMonths, format, parseISO, isSameDay, isSameMonth, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { dateCircleBackground, matchesCategories } from './categories'
import { CategoryFilter } from './CategoryFilter'
import { useCategories } from './useCategories'
import { monthDays } from './monthDays'
import { useLiveQuery } from 'dexie-react-hooks'
import { durationFieldId, formatDuration, type Entry, type EntryDraft } from '../../core/entries'
import { entryRepository } from '../../storage/repository'
import { EntryEditor } from '../entries/EntryEditor'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function Calendar() {
  const categories = useCategories() ?? []
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(() => startOfMonth(today))
  const [selected, setSelected] = useState(today)
  const [editor, setEditor] = useState<Entry | 'new' | null>(null)
  const [retry, setRetry] = useState(0)
  const [storage, setStorage] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    let active = true
    void entryRepository.initialize().then(
      () => { if (active) setStorage('ready') },
      () => { if (active) setStorage('error') },
    )
    return () => { active = false }
  }, [retry])

  const stored = useLiveQuery(async () => {
    if (storage !== 'ready') return
    try {
      return { entries: await entryRepository.list() }
    } catch {
      return { error: true }
    }
  }, [storage, retry])
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const filtered = categoryIds.length > 0
  const categoryById = new Map(categories.map((item) => [item.id, item]))
  const visibleEntries = (stored?.entries ?? []).flatMap((entry) => {
    const entryCategory = categoryById.get(entry.categoryId)
    return matchesCategories(entryCategory, categoryIds) ? [{ ...entry, category: entryCategory }] : []
  })

  async function saveEntry(draft: EntryDraft, id?: string, time?: string) {
    const entry = await entryRepository.save(draft, id, time)
    if (!matchesCategories(categoryById.get(entry.categoryId), categoryIds)) setCategoryIds([])
    selectDate(parseISO(entry.date))
  }
  const entriesFor = (day: Date) => {
    const key = format(day, 'yyyy-MM-dd')
    return visibleEntries.filter((entry) => entry.date === key)
  }
  const selectedEntries = entriesFor(selected)

  function selectDate(day: Date) {
    setMonth(startOfMonth(day))
    setSelected(day)
  }

  function moveMonth(amount: number) {
    const next = addMonths(month, amount)
    selectDate(isSameMonth(next, today) ? today : next)
  }

  return (
    <main className="content">
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Calendar</h1></div>
        <button className="today-button" onClick={() => selectDate(today)}>Today</button>
      </header>

      <CategoryFilter categories={categories} selected={categoryIds} onChange={setCategoryIds} />

      <section className="calendar" data-style={filtered ? '2' : '1'} aria-labelledby="month">
        <div className="calendar-header">
          <h2 id="month" aria-live="polite">{format(month, 'MMMM yyyy')}</h2>
          <div className="month-controls flex gap-1.5">
            <button aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={19} /></button>
            <button aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={19} /></button>
          </div>
        </div>
        <div className="weekdays" aria-hidden="true">
          {weekdays.map((day) => <span key={day}>{day.slice(0, 3)}</span>)}
        </div>
        <div className="month-grid">
          {monthDays(month, 1).map((day) => {
            const activities = entriesFor(day)
            const isToday = isSameDay(day, today)
            const isSelected = isSameDay(day, selected)
            const circle = filtered && dateCircleBackground(activities.map((entry) => entry.category?.color ?? '#a3a3ad'))
            const firstActivity = activities[0]
            return (
              <button
                className="day"
                key={format(day, 'yyyy-MM-dd')}
                data-outside={!isSameMonth(day, month)}
                aria-current={isToday ? 'date' : undefined}
                aria-pressed={isSelected}
                aria-label={format(day, 'EEEE, MMMM d, yyyy') + ', ' + activities.length + ' activities'}
                onClick={() => selectDate(day)}
              >
                <span className="day-number" data-colored={Boolean(circle)} style={{ background: circle || undefined }}>
                  {format(day, 'd')}
                </span>
                {filtered ? (
                  firstActivity && (
                    <span className="day-banner">
                      <span className="day-banner-title">{firstActivity.title}</span>
                      {activities.length > 1 && <span>+{activities.length - 1}</span>}
                    </span>
                  )
                ) : (
                  <>
                    {activities.slice(0, 2).map(({ id, title, category }) => (
                      <span key={id} className="chip" title={title} style={{ color: category?.color }}>{title}</span>
                    ))}
                    {activities.length > 2 && <span className="overflow">+{activities.length - 2} more</span>}
                  </>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="agenda" aria-labelledby="selected-date">
        <header className="agenda-header">
          <div>
            <h2 id="selected-date" aria-live="polite">{format(selected, 'EEEE, MMMM d')}</h2>
            {stored?.entries && (
              <small className="agenda-count">
                {selectedEntries.length} {selectedEntries.length === 1 ? 'activity' : 'activities'}
              </small>
            )}
          </div>
          <button className="today-button" disabled={!stored?.entries} onClick={() => setEditor('new')}>Add entry</button>
        </header>
        {!stored && storage !== 'error' && <p className="empty" role="status">Loading entries…</p>}
        {(stored?.error || storage === 'error') && (
          <p className="empty" role="alert">Could not open local storage.{' '}
            <button className="today-button" onClick={() => {
              if (storage === 'error') setStorage('loading')
              setRetry(retry + 1)
            }}>Retry</button>
          </p>
        )}
        {stored?.entries && selectedEntries.length === 0 && <p className="empty">No activities on this date.</p>}
        {selectedEntries.map(({ category, ...entry }) => (
          <details key={entry.id} className="activity">
            <summary>
              <span className="category-mark" style={{ backgroundColor: category?.color ?? '#a3a3ad' }} />
              <span className="activity-name"><strong>{entry.title}</strong><small>{category?.path.join(' / ') ?? 'Unknown category'} · {format(entry.timestamp, 'HH:mm:ss')}</small></span>
              <span className="duration">{formatDuration(entry.values[durationFieldId])}</span>
              <ChevronRight className="activity-chevron" size={16} aria-hidden="true" />
            </summary>
            {Object.entries(entry.values).filter(([id]) => id !== durationFieldId).map(([id, value]) => (
              <p className="entry-notes" key={id}>{category?.fields?.find((field) => field.id === id)?.name ?? id}: {String(value)} {entry.units?.[id]}</p>
            ))}
            {entry.notes && <p className="entry-notes">{entry.notes}</p>}
            <div className="activity-actions">
              <button className="today-button" onClick={() => setEditor(entry)}>Edit entry</button>
            </div>
          </details>
        ))}
      </section>
      {editor && (
        <EntryEditor
          entry={editor === 'new' ? undefined : editor}
          date={format(selected, 'yyyy-MM-dd')}
          categoryId={categoryIds.length === 1 ? categoryIds[0] : ''}
          onClose={() => setEditor(null)}
          editTime
          onSave={saveEntry}
          onDuplicate={async (id) => { await entryRepository.duplicate(id) }}
          onDelete={(id) => entryRepository.remove(id)}
        />
      )}
    </main>
  )
}

import { useState } from 'react'
import { addMonths, format, isSameDay, isSameMonth, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { categories, dateCircleBackground, matchesCategory } from './categories'
import { monthDays } from './monthDays'
import { sampleEntries } from './sampleEntries'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function Calendar() {
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(() => startOfMonth(today))
  const [selected, setSelected] = useState(today)
  const [entries] = useState(() => sampleEntries(today))
  const [categoryId, setCategoryId] = useState('')
  const category = categories.find(({ id }) => id === categoryId)
  const visibleEntries = entries.filter((entry) => matchesCategory(entry.category, category))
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

      <div className="category-toolbar">
        <label htmlFor="category-filter">Category</label>
        <select id="category-filter" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">All Categories</option>
          {categories.map(({ id, path }) => (
            <option key={id} value={id}>{path.join(' / ')}</option>
          ))}
        </select>
      </div>

      <section className="calendar" data-style={category ? '2' : '1'} aria-labelledby="month">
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
            const circle = category && dateCircleBackground(activities.map((entry) => entry.category.color))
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
                {category ? (
                  firstActivity && (
                    <span className="day-banner">
                      <span className="day-banner-title">{firstActivity.title}</span>
                      {activities.length > 1 && <span>+{activities.length - 1}</span>}
                    </span>
                  )
                ) : (
                  <>
                    {activities.slice(0, 2).map(({ id, title, category }) => (
                      <span key={id} className="chip" title={title} style={{ color: category.color }}>{title}</span>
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
          <h2 id="selected-date" aria-live="polite">{format(selected, 'EEEE, MMMM d')}</h2>
          <span>{selectedEntries.length} {selectedEntries.length === 1 ? 'activity' : 'activities'}</span>
        </header>
        {selectedEntries.length === 0 && <p className="empty">No activities on this date.</p>}
        {selectedEntries.map(({ id, title, category, duration, notes }) => (
          <details key={id} className="activity">
            <summary>
              <span className="category-mark" style={{ backgroundColor: category.color }} />
              <span className="activity-name"><strong>{title}</strong><small>{category.path.join(' / ')}</small></span>
              <span className="duration">{duration}</span>
              <ChevronRight className="activity-chevron" size={16} aria-hidden="true" />
            </summary>
            <p>{notes}</p>
          </details>
        ))}
      </section>
    </main>
  )
}

import { useEffect, useState } from 'react'
import { formatDuration } from '../../core/entries'
import type { Metric } from '../../core/analytics/metrics'
import type { Range } from '../../core/analytics/ranges'
import { summarizeAllocation } from '../../core/analytics/timeAllocation'
import type { CategoryOption } from '../calendar/categories'

const key = 'logbook.analytics.overviewCategories'
const emptyMetric: Metric = { id: '', kind: 'timer', label: 'Timer', unit: 'min', additive: true, observations: [] }
const duration = (minutes: number | undefined) => formatDuration(minutes) || '—'
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })

function loadSelection() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : null
  } catch {
    return null
  }
}

export function TimeOverview({ metric = emptyMetric, categories, timerCategoryIds, range, comparison, onCategory }: {
  metric?: Metric
  categories: CategoryOption[]
  timerCategoryIds: string[]
  range: Range
  comparison?: { current: Range; previous: Range }
  onCategory: (id: string) => void
}) {
  const [saved, setSaved] = useState(loadSelection)
  const direct = new Set([...timerCategoryIds, ...metric.observations.map(({ entry }) => entry.categoryId)])
  const ids = new Set(categories.flatMap(({ id, lineage }) => direct.has(id) ? lineage : []))
  const candidates = categories.filter(({ id }) => ids.has(id))
  const selected = saved ?? candidates.filter(({ id, lineage }) => direct.has(id) &&
    !lineage.slice(0, -1).some((ancestor) => direct.has(ancestor))).map(({ id }) => id)
  const summary = summarizeAllocation(metric, candidates, selected, range)
  const comparing = comparison && summarizeAllocation(metric, candidates, selected, comparison.current, comparison.previous)
  const previousChange = comparing?.total !== undefined && comparing.previous ? (comparing.total - comparing.previous) / comparing.previous : undefined
  const byId = new Map(candidates.map((category) => [category.id, category]))

  useEffect(() => {
    if (!saved) return
    try {
      localStorage.setItem(key, JSON.stringify(saved))
    } catch {
      // Browser settings may disable persistence.
    }
  }, [saved])

  return <>
    <div className="analytics-summary">
      <div className="analytics-card"><small>Summed session time</small><strong>{duration(summary.total)}</strong></div>
      <div className="analytics-card"><small>Elapsed tracked time</small><strong>{duration(summary.elapsed.minutes)}</strong></div>
      <div className="analytics-card"><small>Previous summed time</small><strong>{duration(comparing?.previous)}</strong></div>
      <div className="analytics-card"><small>Change vs. previous</small><strong>{previousChange === undefined ? '—' : percent.format(previousChange)}</strong></div>
    </div>
    <section className="analytics-card">
      <h2>Time by category</h2>
      {summary.rows.length ? <ul className="analytics-breakdown">
        {summary.rows.map(({ id, total }) => {
          const category = byId.get(id)
          const fraction = total !== undefined && summary.total ? total / summary.total : undefined
          const row = comparing?.rows.find((row) => row.id === id)
          return <li key={id}>
            <button className="today-button" onClick={() => onCategory(id)}>{category?.name ?? id}</button>
            <strong>{duration(total)}{fraction !== undefined && ' · ' + percent.format(fraction)}</strong>
            <div className="analytics-breakdown-track" aria-hidden="true"><div style={{
              width: (fraction ?? 0) * 100 + '%', backgroundColor: category?.color,
            }} /></div>
            {total !== undefined && summary.days > 0 && <small>{duration(total / summary.days)} / calendar day</small>}
            {row?.previous !== undefined && <small>Previous {duration(row.previous)}</small>}
          </li>
        })}
      </ul> : <p className="empty">Select timer categories to see recorded time.</p>}
      <p className="analytics-note">Shares use summed session time. Parallel sessions may overlap. Daily averages divide recorded duration by {summary.days} calendar days, and activity outside recordings is unknown.</p>
      {summary.elapsed.minutes !== undefined && <p className="analytics-note">
        Elapsed tracked time counts each recorded clock interval once. Overlapping intervals add {duration(summary.elapsed.overlapMinutes)} to the interval sum.
      </p>}
      {Boolean(summary.elapsed.untimedSessions) && <p className="analytics-note">
        {summary.elapsed.untimedSessions} recorded sessions have no active intervals and contribute only to summed time.
      </p>}
    </section>
    <details className="analytics-card analytics-details">
      <summary>Choose timer categories</summary>
      {candidates.length > 0 ? <fieldset className="overview-selection">
        <legend className="sr-only">Timer categories</legend>
        {candidates.map(({ id, path, lineage }) => {
          const covered = lineage.slice(0, -1).some((ancestor) => selected.includes(ancestor))
          return <label key={id} className="shortcut-check">
            <input type="checkbox" checked={covered || selected.includes(id)} disabled={covered}
              onChange={(event) => setSaved(event.target.checked ? [...selected, id] : selected.filter((value) => value !== id))} />
            {path.join(' / ')}{covered && ' (included by parent)'}
          </label>
        })}
      </fieldset> : <p className="empty">Create a timer shortcut or record a session to add timer categories.</p>}
    </details>
  </>
}

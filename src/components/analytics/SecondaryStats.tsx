import { format, formatDistanceStrict, startOfDay } from 'date-fns'
import { aggregate, distribution, observationsIn, type Metric, type summarize } from '../../core/analytics/metrics'
import type { Range } from '../../core/analytics/ranges'
import type { CategoryOption } from '../calendar/categories'
import { ratingColor, ratingText } from '../../core/ratings'

interface Row { label: string; value: number; color: string }

function Breakdown({ rows, value }: { rows: Row[]; value: (number: number) => string }) {
  const max = rows.reduce((max, row) => Math.max(max, Math.abs(row.value)), 0)
  if (!rows.length) return <p className="empty">No observations in this period.</p>
  return <ul className="analytics-breakdown">
    {rows.map((row) => <li key={row.label}>
      <span>{row.label}</span><strong>{value(row.value)}</strong>
      <div className="analytics-breakdown-track" aria-hidden="true"><div style={{
        width: (max ? Math.abs(row.value) / max * 100 : 0) + '%', backgroundColor: row.color,
      }} /></div>
    </li>)}
  </ul>
}

export function SecondaryStats({ metric, range, now, summary, value, categories, category }: {
  metric: Metric
  range: Range
  now: Date
  summary: ReturnType<typeof summarize>
  value: (number: number | null | undefined) => string
  categories: CategoryOption[]
  category?: CategoryOption
}) {
  if (metric.kind === 'intensity') {
    const counts = new Map<number, number>()
    for (const { value } of observationsIn(metric.observations, range)) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
    const scale = metric.rating
    return <details className="analytics-card analytics-details">
      <summary>Rating distribution</summary>
      <Breakdown value={String} rows={[...counts].sort(([a], [b]) => a - b).map(([rating, count]) => ({
        label: scale ? ratingText(scale, rating) : String(rating), value: count,
        color: (scale && ratingColor(scale, rating)) ?? category?.color ?? '#a5b4fc',
      }))} />
    </details>
  }
  if (metric.kind === 'measurement' && metric.additive) return <details className="analytics-card analytics-details">
    <summary>More statistics</summary>
    <dl><div><dt>Total</dt><dd>{value(summary.sum)}</dd></div></dl>
  </details>
  if (metric.kind !== 'timer' && metric.kind !== 'counter') return null
  const counters = metric.kind === 'counter'
  const today = aggregate(metric.kind, observationsIn(metric.observations, { start: startOfDay(now), end: now }))
  const last = metric.observations.reduce((latest, { at }) => at <= +now ? Math.max(latest, at) : latest, -Infinity)
  const rows: [string, string][] = [['Today', value(today)]]
  if (counters) {
    rows.push(
      ['Average per day with observations', value(summary.observedAverage)],
      ['Lowest recorded daily total', value(summary.lowDay)],
      ['Last observation', Number.isFinite(last) ? formatDistanceStrict(last, now, { addSuffix: true }) : '—'],
    )
  } else {
    rows.push(['Longest session', value(summary.longestSession)])
  }
  if (summary.days >= 7) rows.push([`Average per calendar week (${summary.weeks} included)`,
    value(summary.total !== null ? summary.total / summary.weeks : null)])
  if (summary.days >= 28) rows.push([`Average per calendar month (${summary.months} included)`,
    value(summary.total !== null ? summary.total / summary.months : null)])

  const color = category?.color ?? '#a5b4fc'
  const occurrences = { ...metric, observations: metric.observations.map((point) => ({ ...point, value: 1 })) }
  const hourly = counters ? distribution(occurrences, range, ({ at }) => format(at, 'HH:00')) : undefined
  const weekday = counters ? distribution(occurrences, range, ({ at }) => format(at, 'EEEE')) : undefined
  const byId = new Map(categories.map((category) => [category.id, category]))
  function branchOf(id: string) {
    const item = byId.get(id)
    if (!item) return id
    return category ? item.lineage[category.lineage.length] ?? category.id : item.lineage[0]
  }
  const byBranch = counters ? undefined : distribution(metric, range, ({ entry }) => branchOf(entry.categoryId))
  return (
    <>
      <details className="analytics-card analytics-details">
        <summary>More statistics</summary>
        <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="analytics-note">{counters
          ? 'Calendar averages divide recorded quantity by calendar time. Logging coverage is unknown. Partial weeks and months each count as one.'
          : 'Session summaries include the active portion inside the selected dates. Partial weeks and months each count as one.'}</p>
      </details>
      {hourly && weekday && <details className="analytics-card analytics-details">
        <summary>When observations were recorded</summary>
        <h3>By local hour</h3>
        <Breakdown value={String} rows={[...hourly].sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value, color }))} />
        <h3>By weekday</h3>
        <Breakdown value={String} rows={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
          .flatMap((label) => weekday.has(label) ? [{ label, value: weekday.get(label)!, color }] : [])} />
      </details>}
      {byBranch && <details className="analytics-card analytics-details">
        <summary>Duration by category</summary>
        <Breakdown value={value} rows={[...byBranch].sort(([, a], [, b]) => b - a).map(([id, value]) => ({
          label: (byId.get(id)?.name ?? 'Unknown category') + (id === category?.id ? ' (direct entries)' : ''),
          value, color: byId.get(id)?.color ?? color,
        }))} />
      </details>}
    </>
  )
}

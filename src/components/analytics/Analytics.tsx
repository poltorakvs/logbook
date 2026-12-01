import { useEffect, useMemo, useState } from 'react'
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { comparisonRanges, dateFromInput, defaultGranularity, localDate, moveAnchor, periods, rangeFor, type Granularity, type Period } from '../../core/analytics/ranges'
import { aggregate, bucketSeries, observationsIn, periodChange, resolveMetrics, rollingAverages, summarize, timerMetricId, type Metric } from '../../core/analytics/metrics'
import { TrendChart } from './TrendChart'
import { SecondaryStats } from './SecondaryStats'
import { ratingMeaning, ratingText, standardRating } from '../../core/ratings'
import { SleepAnalytics } from './SleepAnalytics'
import { TimeOverview } from './TimeOverview'
import { TimeProjection } from './TimeProjection'

const preferenceKey = 'logbook.analytics'
const overviewId = 'time-overview'
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
function duration(minutes: number) {
  const seconds = Math.round(Math.abs(minutes) * 60)
  const hours = Math.floor(seconds / 3600)
  const wholeMinutes = Math.floor(seconds / 60) % 60
  return [hours ? hours + 'h' : '', wholeMinutes ? wholeMinutes + 'm' : '',
    seconds % 60 ? seconds % 60 + 's' : ''].filter(Boolean).join(' ') || '0m'
}

function valueFormatter(metric: Metric) {
  return (value: number) => metric.kind === 'timer' ? duration(value) : number.format(value) + (metric.unit ? ' ' + metric.unit : '')
}

function readPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}')
    return {
      category: typeof stored.category === 'string' ? stored.category : '',
      period: periods.includes(stored.period) ? stored.period as Period : 'Week' as Period,
      anchor: typeof stored.anchor === 'string' ? dateFromInput(stored.anchor) : undefined,
      from: typeof stored.from === 'string' ? stored.from : '',
      to: typeof stored.to === 'string' ? stored.to : '',
    }
  } catch {
    return { category: '', period: 'Week' as Period, anchor: undefined, from: '', to: '' }
  }
}

export function Analytics({ initialCategory }: { initialCategory?: string }) {
  const [preferences] = useState(readPreferences)
  const [categoryId, setCategory] = useState(initialCategory ?? preferences.category)
  const [period, setPeriod] = useState<Period>(preferences.period)
  const [anchor, setAnchor] = useState(() => preferences.anchor ?? new Date())
  const [from, setFrom] = useState(preferences.from)
  const [to, setTo] = useState(preferences.to)
  const [metricId, setMetric] = useState('')
  const [granularityOverride, setGranularity] = useState<Granularity>()
  const [rollingDays, setRollingDays] = useState(0)
  const [, refreshClock] = useState(0)
  const categories = useCategories()
  const stored = useLiveQuery(async () => {
    try {
      const [entries, shortcuts] = await Promise.all([entryRepository.list(), entryRepository.shortcuts()])
      return { entries, shortcuts }
    } catch {
      return null
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({ category: categoryId, period, anchor: localDate(anchor), from, to }))
    } catch {
      // Preferences are optional when browser storage is unavailable.
    }
  }, [categoryId, period, anchor, from, to])
  useEffect(() => {
    const update = () => refreshClock((tick) => tick + 1)
    const clock = window.setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(clock)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  const category = categories?.find(({ id }) => id === categoryId)
  const overview = categoryId === overviewId
  const selectedId = overview ? overviewId : category?.id ?? ''
  const metrics = useMemo(() => {
    if (!categories || !stored) return []
    const scope = selectedId === overviewId ? '' : selectedId
    const ids = new Set(categories.filter(({ lineage }) => !scope || lineage.includes(scope)).map(({ id }) => id))
    return resolveMetrics(stored.entries.filter(({ categoryId }) => !scope || ids.has(categoryId)), categories,
      stored.shortcuts.filter(({ categoryId }) => !scope || ids.has(categoryId)))
  }, [categories, stored, selectedId])
  const metric = overview ? metrics.find(({ kind }) => kind === 'timer') : metrics.find(({ id }) => id === metricId) ?? metrics[0]
  const now = new Date()
  const bounds = metric?.observations.reduce((bounds, point) => ({
    first: Math.min(bounds.first, point.at), last: Math.max(bounds.last, point.end === undefined ? point.at : point.end - 1),
  }), { first: Infinity, last: -Infinity })
  const range = rangeFor(period, anchor, Number.isFinite(bounds?.first) ? new Date(bounds!.first) : now,
    Number.isFinite(bounds?.last) ? new Date(bounds!.last) : now, from, to)
  const days = range ? differenceInCalendarDays(range.end, range.start) : 0
  const granularities: Granularity[] = [
    ...(days <= 7 ? ['Hour' as const] : []), ...(days <= 400 ? ['Day' as const] : []),
    ...(days <= 365 * 5 ? ['Week' as const] : []), 'Month', ...(days > 365 * 5 ? ['Year' as const] : []),
  ]
  const granularity = granularityOverride && granularities.includes(granularityOverride)
    ? granularityOverride : range ? defaultGranularity(period, range) : 'Day'
  const summaryRange = range && range.start < now ? { start: range.start, end: new Date(Math.min(+range.end, +now)) } : range
  const chartMetric = !overview && metric?.kind !== 'sleep' ? metric : undefined
  const summary = chartMetric && summaryRange ? summarize(chartMetric, summaryRange) : undefined
  const buckets = chartMetric && range ? bucketSeries(chartMetric, range, granularity) : []
  const comparable = metric?.kind === 'counter' || metric?.kind === 'timer'
  const comparison = (comparable || overview) && range ? comparisonRanges(period, range, now) : undefined
  const change = chartMetric && comparison ? periodChange(chartMetric, comparison.current, comparison.previous) : undefined
  const changeLabel = change?.percent == null ? '—' : (change.percent > 0 ? '+' : '') + number.format(change.percent) + '%'
  const rolling = comparable && chartMetric && range && granularity === 'Day' && rollingDays
    ? rollingAverages(chartMetric, range, rollingDays) : undefined
  const formatter = metric ? valueFormatter(metric) : number.format
  const value = (n: number | null | undefined) => n == null ? '—' : formatter(n)
  const dateLabel = range && (days === 1 ? format(range.start, 'EEE, MMM d, yyyy')
    : format(range.start, 'MMM d, yyyy') + ' – ' + format(addDays(range.end, -1), 'MMM d, yyyy'))

  function selectCategory(id: string) {
    setCategory(id)
    setMetric('')
  }

  function shiftPeriod(direction: number) {
    if (period === 'Custom' && range) {
      setFrom(localDate(addDays(range.start, days * direction)))
      setTo(localDate(addDays(range.end, days * direction - 1)))
    } else {
      setAnchor(moveAnchor(period, anchor, direction))
    }
  }

  const cards: [string, string][] = !metric || !summary ? [] : metric.kind === 'timer' ? [
    ['Total duration', value(summary.total)], ['Daily average', value(summary.dailyAverage)],
    ['Sessions', number.format(summary.sessions)], ['Average session', value(summary.averageSession)],
  ] : metric.kind === 'counter' ? [
    ['Recorded total', value(summary.total)], ['Daily average', value(summary.dailyAverage)],
    ['Occurrences', number.format(summary.sessions)], ['Change vs. previous', changeLabel],
  ] : metric.kind === 'measurement' || metric.kind === 'intensity' ? [
    ['Latest value', metric.rating && summary.latest ? ratingText(metric.rating, summary.latest.value) : value(summary.latest?.value)], ['Average', value(summary.total)],
    ['Minimum', value(summary.min)], ['Maximum', value(summary.max)],
  ] : metric.kind === 'completion' ? [
    ['Completed', summary.count ? value(summary.total) : '0'],
    ['Completion rate', summary.count && summary.total !== null ? number.format(summary.total / summary.count * 100) + '%' : '—'],
    ['Recorded responses', number.format(summary.count)],
  ] : [['Entry count', number.format(summary.count)]]

  return (
    <main className="content analytics">
      <header className="page-header"><div><p className="brand">Logbook</p><h1>Analytics</h1></div></header>
      <section className="analytics-card analytics-filters" aria-label="Analytics filters">
        <label className="analytics-inline">Category
          <select value={selectedId} onChange={(event) => selectCategory(event.target.value)} disabled={!categories}>
            <option value={overviewId}>Overview · time allocation</option>
            <option value="">All categories</option>
            {categories?.map((item) => <option key={item.id} value={item.id}>{item.path.join(' / ')}</option>)}
          </select>
        </label>
        <div className="analytics-periods" role="group" aria-label="Period">
          {periods.map((item) => (
            <button key={item} className="today-button" aria-pressed={item === period} onClick={() => {
              setPeriod(item)
              setGranularity(undefined)
              if (item === 'Custom' && range) {
                if (!from) setFrom(localDate(range.start))
                if (!to) setTo(localDate(addDays(range.end, -1)))
              }
            }}>{item}</button>
          ))}
        </div>
        {period === 'Custom' && <div className="activity-filter-dates">
          <label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        </div>}
        <div className="analytics-date">
          {period !== 'All time' && <button className="today-button timer-icon" disabled={!range}
            aria-label="Previous period" onClick={() => shiftPeriod(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>}
          <strong aria-live="polite">{dateLabel ?? 'Choose a valid date range'}</strong>
          {period !== 'All time' && <button className="today-button timer-icon" disabled={!range}
            aria-label="Next period" onClick={() => shiftPeriod(1)}><ChevronRight size={18} aria-hidden="true" /></button>}
        </div>
        {period !== 'All time' && period !== 'Custom' && range && (now < range.start || now >= range.end) &&
          <button className="today-button analytics-current" onClick={() => setAnchor(now)}>Jump to current period</button>}
        {!overview && metrics.length > 1 && <label className="analytics-inline">Tracker or field
          <select value={metric?.id ?? ''} onChange={(event) => setMetric(event.target.value)}>
            {metrics.map((item) => {
              const scale = item.rating
              const fields = scale ? categories?.flatMap(({ fields }) =>
                fields?.filter((field) => field.type === 'rating' && field.id === item.fieldId) ?? []) : []
              const current = scale && fields?.some((field) => ratingMeaning(field.rating ?? standardRating) === ratingMeaning(scale))
              const last = scale && item.observations.reduce((latest, { at }) => Math.max(latest, at), -Infinity)
              const suffix = scale ? ` · ${scale.min}–${scale.max}${current ? '' : Number.isFinite(last) ? ' · through ' + format(last!, 'MMM d, yyyy') : ' · archived'}` :
                item.unit && item.kind !== 'timer' ? ' · ' + item.unit : ''
              return <option key={item.id} value={item.id}>{item.label} · {item.kind === 'intensity' ? 'rating' : item.kind}{suffix}</option>
            })}
          </select>
        </label>}
      </section>
      {(stored === undefined || categories === undefined) && <p role="status">Loading analytics…</p>}
      {(stored === null || categories === null) && <p role="alert">Could not load local analytics data.</p>}
      {stored && categories && !overview && !metric && <p className="empty">No tracker observations for this category yet.</p>}
      {overview && categories && stored && summaryRange && <TimeOverview metric={metric} categories={categories}
        timerCategoryIds={stored.shortcuts.filter(({ actionId }) => actionId === 'timer').map(({ categoryId }) => categoryId)}
        range={summaryRange} comparison={comparison} onCategory={(id) => { selectCategory(id); setMetric(timerMetricId) }} />}
      {metric?.kind === 'sleep' && range && <SleepAnalytics metric={metric} range={range} color={category?.color ?? '#a5b4fc'} />}
      {!overview && metric && metric.kind !== 'sleep' && range && summary && <>
        <div className="analytics-summary">
          {cards.map(([label, value]) => <div className="analytics-card" key={label}><small>{label}</small><strong>{value}</strong></div>)}
        </div>
        {(metric.kind === 'counter' || metric.kind === 'timer') && summary.days > 0 &&
          <p className="analytics-note">Daily average covers {summary.days} calendar days from the first recorded observation or the start of this range.</p>}
        <section className="analytics-card">
          <div className="analytics-chart-header">
            <h2>{metric.label} trend</h2>
            <label className="analytics-inline">Group by
              <select value={granularity} onChange={(event) => setGranularity(event.target.value as Granularity)}>
                {granularities.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
          <TrendChart key={metric.id} buckets={buckets} granularity={granularity} color={category?.color ?? '#a5b4fc'}
            valueLabel={formatter} detailLabel={metric.rating ? (value) => ratingText(metric.rating!, value) : undefined}
            bars={metric.kind !== 'intensity' && metric.kind !== 'measurement'} rolling={rolling} />
        </section>
        {comparable && granularity === 'Day' && <details className="analytics-card analytics-details">
          <summary>Rolling averages</summary>
          <label className="analytics-inline">Rolling daily average
            <select value={rollingDays} onChange={(event) => setRollingDays(Number(event.target.value))}>
              <option value={0}>Off</option><option value={7}>7 days</option><option value={30}>30 days</option>
            </select>
          </label>
          {rolling && <p className="analytics-note">Recorded {metric.kind === 'timer' ? 'duration' : 'quantity'} per calendar day over the trailing {rollingDays} days, starting at the first observation.</p>}
        </details>}
        {comparison && <details className="analytics-card analytics-details">
          <summary>Previous period comparison</summary>
          <dl>
            <div><dt>Selected period</dt><dd>{value(change?.now)}</dd></div>
            <div><dt>Previous period</dt><dd>{value(change?.before)}</dd></div>
            <div><dt>Change</dt><dd>{changeLabel}</dd></div>
          </dl>
          {range.end > now && <p className="analytics-note">In-progress periods are compared over matching elapsed calendar time.</p>}
          {change?.percent == null && <p className="analytics-note">Percentage change requires observations in both periods and a nonzero previous total.</p>}
        </details>}
        {summaryRange && <SecondaryStats metric={metric} range={summaryRange} now={now}
          summary={summary} value={value} categories={categories ?? []} category={category} />}
        {comparable && summaryRange && metrics.some(({ kind }) => kind === 'intensity') &&
          <details className="analytics-card analytics-details">
            <summary>Additional ratings</summary>
            <dl>{metrics.filter(({ kind }) => kind === 'intensity').map((rating) => {
              const average = aggregate('intensity', observationsIn(rating.observations, summaryRange))
              return <div key={rating.id}><dt>
                <button className="today-button" onClick={() => setMetric(rating.id)}>{rating.label}
                  {rating.rating && ` · ${rating.rating.min}–${rating.rating.max}`}</button>
              </dt><dd>{average === null ? '—' : number.format(average)} average</dd></div>
            })}</dl>
          </details>}
        {metric.kind === 'timer' && summaryRange && <TimeProjection metric={metric} range={summaryRange} now={now} />}
      </>}
    </main>
  )
}

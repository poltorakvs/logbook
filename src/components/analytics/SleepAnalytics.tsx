import { useState } from 'react'
import { formatDuration, type Entry } from '../../core/entries'
import { sleepClock, sleepDuration, sleepStats, type SleepRecord } from '../../core/sleep'
import { observationsIn, type Metric } from '../../core/analytics/metrics'
import type { Range } from '../../core/analytics/ranges'

function clock(minutes?: number) {
  if (minutes === undefined) return '—'
  const rounded = Math.round(minutes) % 1440
  return String(Math.floor(rounded / 60)).padStart(2, '0') + ':' + String(rounded % 60).padStart(2, '0')
}

function offset(minutes: number) {
  return 'UTC' + (minutes < 0 ? '−' : '+') + clock(Math.abs(minutes))
}

export function SleepAnalytics({ metric, range, color }: { metric: Metric; range: Range; color: string }) {
  const [naps, setNaps] = useState(false)
  const [estimate, setEstimate] = useState(false)
  const entries = observationsIn(metric.observations, range).map(({ entry }) => entry)
    .filter((entry): entry is Entry & { sleep: SleepRecord } => entry.sleep?.nap === naps)
    .sort((a, b) => a.date.localeCompare(b.date) || a.timestamp - b.timestamp)
  const stats = sleepStats(entries)
  const average = estimate ? stats.averageSleep : stats.averageBed
  const total = estimate ? (stats.estimatedCount ? stats.sleep : undefined) : (entries.length ? stats.timeInBed : undefined)
  const startHour = naps ? 0 : 12
  const startMinute = startHour * 60
  const schedule = entries.map(({ id, date, sleep }) => {
    const start = (sleepClock(sleep.bed) - startMinute + 1440) % 1440
    const { timeInBed, estimate } = sleepDuration(sleep)
    return { id, date, sleep, start, timeInBed, estimate }
  })
  const width = Math.max(1440, Math.ceil(schedule.reduce((end, item) => Math.max(end, item.start + item.timeInBed), 0) / 360) * 360)
  const maxDuration = schedule.reduce((max, row) => Math.max(max, (estimate ? row.estimate : row.timeInBed) ?? 0), 1)
  return <>
    <div className="analytics-card analytics-chart-header">
      <label className="analytics-inline">Sessions<select value={naps ? 'naps' : 'nights'} onChange={(event) => setNaps(event.target.value === 'naps')}>
        <option value="nights">Overnight</option><option value="naps">Naps</option>
      </select></label>
      <label className="analytics-inline">Duration<select value={estimate ? 'sleep' : 'bed'} onChange={(event) => setEstimate(event.target.value === 'sleep')}>
        <option value="bed">Time in bed</option><option value="sleep">Reported or estimated sleep</option>
      </select></label>
    </div>
    <div className="analytics-summary">
      {[
        ['Average bedtime', clock(stats.bedtime.mean)], ['Average wake time', clock(stats.wake.mean)],
        [estimate ? 'Average sleep' : 'Average time in bed', formatDuration(average) || '—'],
        [estimate ? 'Total sleep' : 'Total time in bed', formatDuration(total) || '—'],
      ].map(([label, value]) => <div className="analytics-card" key={label}><small>{label}</small><strong>{value}</strong></div>)}
    </div>
    <section className="analytics-card">
      <h2>{naps ? 'Nap schedule' : 'Sleep schedule'}</h2>
      <p className="analytics-note">Each bar starts at local bedtime and spans the elapsed time in bed. Dates use the local bedtime date.</p>
      {!schedule.length ? <p className="empty">No sessions in this period.</p> : <>
        <div className="sleep-axis" aria-hidden="true">{Array.from({ length: width / 360 + 1 }, (_, index) =>
          <span key={index}>{clock((startMinute + index * 360) % 1440)}</span>)}</div>
        <ul className="analytics-breakdown">{schedule.map(({ id, date, sleep, start, timeInBed }) => <li key={id}>
          <span>{date}</span><strong>{clock(sleepClock(sleep.bed))}–{clock(sleepClock(sleep.wake))}</strong>
          <div className="analytics-breakdown-track" aria-hidden="true"><div style={{
            marginInlineStart: start / width * 100 + '%', width: timeInBed / width * 100 + '%', backgroundColor: color,
          }} /></div>
          {sleep.bed.offset !== sleep.wake.offset && <small>{offset(sleep.bed.offset)} → {offset(sleep.wake.offset)}</small>}
        </li>)}</ul>
      </>}
    </section>
    <details className="analytics-card analytics-details">
      <summary>Duration trend</summary>
      <ul className="analytics-breakdown">{schedule.map(({ id, date, timeInBed, estimate: sleep }) => {
        const minutes = estimate ? sleep : timeInBed
        return <li key={id}><span>{date}</span><strong>{formatDuration(minutes) || '—'}</strong>
          <div className="analytics-breakdown-track" aria-hidden="true"><div style={{
            width: (minutes ?? 0) / maxDuration * 100 + '%', backgroundColor: color,
          }} /></div></li>
      })}</ul>
    </details>
    <details className="analytics-card analytics-details">
      <summary>Bedtime and wake regularity</summary>
      <dl>
        <div><dt>Earliest bedtime</dt><dd>{clock(stats.earliest)}</dd></div>
        <div><dt>Latest bedtime</dt><dd>{clock(stats.latest)}</dd></div>
        <div><dt>Bedtime regularity</dt><dd>{stats.bedtime.regularity === undefined ? '—' : Math.round(stats.bedtime.regularity * 100) + '%'}</dd></div>
        <div><dt>Wake-time regularity</dt><dd>{stats.wake.regularity === undefined ? '—' : Math.round(stats.wake.regularity * 100) + '%'}</dd></div>
      </dl>
      <p className="analytics-note">{stats.estimatedCount} of {entries.length} sessions have a reported or estimated sleep duration. Regularity measures how closely recorded local clock times cluster.</p>
    </details>
  </>
}

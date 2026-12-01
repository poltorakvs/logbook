import { useState } from 'react'
import type { Metric } from '../../core/analytics/metrics'
import type { Range } from '../../core/analytics/ranges'
import { projectDuration, projectionBaseline, projectionRange } from '../../core/analytics/timeAllocation'

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

function nonnegative(input: string) {
  const parsed = Number(input)
  return input !== '' && Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function TimeProjection({ metric, range, now }: { metric: Metric; range: Range; now: Date }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(false)
  const [allDays, setAllDays] = useState(false)
  const [mode, setMode] = useState('years')
  const [years, setYears] = useState('')
  const [age, setAge] = useState('')
  const [target, setTarget] = useState('')
  const [alternative, setAlternative] = useState('')
  const baseline = open ? projectionBaseline(metric, selected ? range : projectionRange(now), allDays) : undefined
  const currentAge = nonnegative(age)
  const targetAge = nonnegative(target)
  const horizon = mode === 'years' ? nonnegative(years) :
    currentAge !== undefined && targetAge !== undefined && targetAge >= currentAge ? targetAge - currentAge : undefined
  const projected = baseline?.minutes === undefined ? undefined : projectDuration(baseline.minutes, horizon)
  const other = nonnegative(alternative)
  const difference = baseline?.minutes !== undefined && other !== undefined ? projectDuration(baseline.minutes - other, horizon) : undefined
  const validAge = mode !== 'ages' || !age || !target || horizon !== undefined

  return <details className="analytics-card analytics-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Time Projection</summary>
    {open && <>
      <p className="analytics-note">Projection assumes unchanged behaviour. Parallel sessions can make recorded duration exceed elapsed clock time.</p>
      <div className="analytics-branches">
        <label className="analytics-inline">Average period<select value={selected ? 'selected' : 'recent'} onChange={(event) => setSelected(event.target.value === 'selected')}>
          <option value="recent">Last 30 days</option><option value="selected">Selected period</option>
        </select></label>
        <label className="analytics-inline">Average denominator<select value={allDays ? 'calendar' : 'observed'} onChange={(event) => setAllDays(event.target.value === 'calendar')}>
          <option value="observed">Days with recordings</option><option value="calendar">All calendar days</option>
        </select></label>
      </div>
      {baseline && <p className="analytics-note">
        {baseline.observedDays} of {baseline.calendarDays} calendar days have recordings. The average divides logged duration by {baseline.denominator} days.
        {allDays && ' Days without recordings contribute no logged duration. Their activity is unknown.'}
      </p>}
      {!projected ? <p className="empty">No recorded duration in this period.</p> : <>
        <dl>
          <div><dt>Average recorded duration</dt><dd>{number.format(baseline!.minutes!)} min/day</dd></div>
          <div><dt>Per week</dt><dd>{number.format(projected.weekHours)} h</dd></div>
          <div><dt>Per average month</dt><dd>{number.format(projected.monthHours)} h</dd></div>
          <div><dt>Per year</dt><dd>{number.format(projected.yearHours)} h · {number.format(projected.yearDays)} days</dd></div>
          <div><dt>Share of total calendar time</dt><dd>{number.format(projected.percent)}%</dd></div>
        </dl>
        <label className="analytics-inline">Horizon<select value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="years">Number of years</option><option value="ages">Current and hypothetical ages</option>
        </select></label>
        <div className="activity-filter-dates">
          {mode === 'years' ? <label>Years<input type="number" min="0" step="any" value={years} onChange={(event) => setYears(event.target.value)} /></label> : <>
            <label>Current age<input type="number" min="0" step="any" value={age} onChange={(event) => setAge(event.target.value)} /></label>
            <label>Hypothetical target age<input type="number" min="0" step="any" value={target} onChange={(event) => setTarget(event.target.value)} /></label>
          </>}
        </div>
        {!validAge && <p role="status">Enter a target age at or above the current age.</p>}
        {projected.yearsSpent !== undefined && <p>{number.format(projected.yearsSpent)} years spent on the activity over {number.format(horizon!)} years.</p>}
        <label className="analytics-inline">Alternative minutes per day<input type="number" min="0" step="any" value={alternative}
          placeholder="Optional" onChange={(event) => setAlternative(event.target.value)} /></label>
        {difference && <p>{number.format(Math.abs(difference.yearHours))} hours {difference.yearHours < 0 ? 'more' : 'available to reallocate'} per year
          {difference.yearsSpent !== undefined && <> · {number.format(Math.abs(difference.yearsSpent))} years {difference.yearsSpent < 0 ? 'more' : 'available to reallocate'} over this horizon</>}.</p>}
      </>}
    </>}
  </details>
}

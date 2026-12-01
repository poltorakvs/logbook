import { useState } from 'react'
import { format } from 'date-fns'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Entry } from '../../core/entries'
import type { Granularity } from '../../core/analytics/ranges'

interface Bucket { start: Date; value: number | null; entries: Entry[] }

export function TrendChart({ buckets, granularity, color, bars, valueLabel, detailLabel = valueLabel, rolling }: {
  buckets: Bucket[]
  granularity: Granularity
  color: string
  bars: boolean
  valueLabel: (value: number) => string
  detailLabel?: (value: number) => string
  rolling?: (number | null)[]
}) {
  const [selected, setSelected] = useState<number>()
  const data = buckets.map((bucket, index) => ({
    id: bucket.start.getTime(),
    value: bucket.value,
    rolling: rolling?.[index],
  }))
  const bucket = buckets.find(({ start }) => start.getTime() === selected)
  const label = (id: number) => format(id, granularity === 'Hour' ? 'HH:mm' :
    granularity === 'Year' ? 'yyyy' : granularity === 'Month' ? 'MMM yy' : 'MMM d')
  const exactLabel = (id: number) => format(id, granularity === 'Hour' ? 'MMM d, yyyy HH:mm xxx'
    : granularity === 'Month' ? 'MMMM yyyy' : granularity === 'Year' ? 'yyyy' : 'MMM d, yyyy')
  const recorded = buckets.filter(({ value }) => value !== null)

  if (!recorded.length) return <p className="empty">No observations in this period.</p>
  return (
    <>
      <div className="analytics-chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 12, right: 10, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="id" tickFormatter={label} minTickGap={24} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
            <YAxis width={64} tickFormatter={valueLabel} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
            <Tooltip labelFormatter={(id) => exactLabel(Number(id))}
              formatter={(value) => typeof value === 'number' ? detailLabel(value) : ''}
              contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)', borderRadius: 8 }}
              labelStyle={{ color: 'var(--accent)' }} />
            {bars
              ? <Bar name="Recorded" dataKey="value" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false}
                  onClick={(_, index) => setSelected(data[index]?.id)} />
              : <Line name="Recorded" type="linear" dataKey="value" stroke={color} strokeWidth={2}
                  activeDot={false} dot={({ cx, cy, index, value }) => typeof value === 'number'
                    ? <circle key={index} cx={cx} cy={cy} r={5} fill={color} onClick={() => setSelected(data[index]?.id)} />
                    : <g key={index} />} isAnimationActive={false} />}
            {rolling && <Line name="Rolling daily average" dataKey="rolling" stroke="var(--accent)"
              strokeDasharray="4 4" dot={false} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <label className="analytics-inline">Inspect interval
        <select value={bucket?.start.getTime() ?? ''} onChange={(event) => setSelected(event.target.value ? Number(event.target.value) : undefined)}>
          <option value="">Choose an interval</option>
          {bucket?.value === null && <option value={bucket.start.getTime()}>{exactLabel(bucket.start.getTime())}</option>}
          {recorded.map(({ start }) => <option key={start.getTime()} value={start.getTime()}>{exactLabel(start.getTime())}</option>)}
        </select>
      </label>
      {bucket && (
        <div className="analytics-interval">
          <h3>{exactLabel(bucket.start.getTime())} · {bucket.value === null ? 'No observations' : detailLabel(bucket.value)}</h3>
          {bucket.entries.map((entry) => (
            <article className="quick-recent-row" key={entry.id}><div>
              <strong>{entry.title}</strong>
              <small>{entry.date} · {format(entry.timestamp, 'HH:mm')}</small>
              {entry.notes && <p className="entry-notes">{entry.notes}</p>}
            </div></article>
          ))}
        </div>
      )}
    </>
  )
}

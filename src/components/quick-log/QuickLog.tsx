import { useEffect, useState } from 'react'
import { format, formatDistance, startOfDay } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { fieldUnit } from '../../core/fields'
import { durationFieldId, formatDuration, type Entry, type FieldValue } from '../../core/entries'
import type { ActiveTimer } from '../../core/timer'
import { quickActions, type ActionInput, type Shortcut } from '../../core/quickActions'
import { entryRepository } from '../../storage/repository'
import { useCategories } from '../calendar/useCategories'
import { ActionControls } from './ActionControls'
import { ShortcutForm } from './ShortcutForm'
import { DetailsPanel } from './DetailsPanel'
import { quickLogOnLaunch } from '../navigation/sections'
import { TimerClock } from '../timer/TimerClock'
import { observationsIn, resolveMetrics } from '../../core/analytics/metrics'
import { ratingText } from '../../core/ratings'
import { SleepControls } from './SleepControls'

export function QuickLog({ timers }: { timers?: ActiveTimer[] }) {
  const categories = useCategories() ?? []
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Shortcut | 'new' | null>(null)
  const [undo, setUndo] = useState<Entry[]>([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => new Date())
  const [launch, setLaunch] = useState(() => quickLogOnLaunch())
  const [details, setDetails] = useState<{ shortcutId: string; entry?: Entry; timerId?: string }>()
  const [busyTimer, setBusyTimer] = useState<string>()
  const data = useLiveQuery(async () => {
    try {
      const [shortcuts, entries, pendingSleep] = await Promise.all([
        entryRepository.shortcuts(), entryRepository.list(), entryRepository.pendingSleep(),
      ])
      return { shortcuts: shortcuts.sort((a, b) => a.order - b.order), entries, pendingSleep }
    } catch {
      return null
    }
  })

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!undo.length) return
    const timeout = window.setTimeout(() => setUndo([]), 12_000)
    return () => window.clearTimeout(timeout)
  }, [undo])

  async function change(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch {
      setError('Could not save this change to local storage.')
    }
  }

  function logged(shortcut: Shortcut, entry: Entry) {
    setUndo((previous) => [...previous, entry])
    setNow(new Date())
    setMessage('Logged ' + shortcut.name)
    if (shortcut.followUp && !entry.sleep) setDetails({ shortcutId: shortcut.id, entry })
  }

  async function log(shortcut: Shortcut, input: ActionInput) {
    const timestamp = new Date()
    setError('')
    try {
      logged(shortcut, await entryRepository.logShortcut(shortcut, input, timestamp))
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not log this observation.')
      return false
    }
  }

  const shortcuts = data?.shortcuts ?? []
  const entries = data?.entries ?? []
  const today = format(now, 'yyyy-MM-dd')
  const latestUndo = undo.at(-1)
  const timerMetric = resolveMetrics(entries, [], []).find(({ kind }) => kind === 'timer')
  const todayDurations = new Map<string, number>()
  for (const { entry, value } of observationsIn(timerMetric?.observations ?? [], { start: startOfDay(now), end: now })) {
    todayDurations.set(entry.categoryId, (todayDurations.get(entry.categoryId) ?? 0) + value)
  }

  async function toggleTimer(shortcut: Shortcut, timestamp: number, timer?: ActiveTimer) {
    if (busyTimer) return
    setBusyTimer(shortcut.id)
    setError('')
    try {
      if (timer) logged(shortcut, await entryRepository.finishTimer(timer.id, {}, undefined, timestamp, true))
      else {
        await entryRepository.startTimer(shortcut.categoryId, { title: shortcut.name, notes: '', shortcutId: shortcut.id }, timestamp)
        setMessage('Started ' + shortcut.name)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the timer.')
    } finally {
      setBusyTimer(undefined)
    }
  }

  return (
    <main className="content quick-log">
      <header className="page-header">
        <div><p className="brand">Logbook</p><h1>Quick Log</h1></div>
        <button className="today-button" disabled={!data} onClick={() => {
          setEditing(!editing)
          setForm(null)
        }}>{editing ? 'Done' : 'Edit'}</button>
      </header>
      {data === undefined && <p role="status">Loading shortcuts…</p>}
      {data === null && <p role="alert">Could not open local storage.</p>}
      {error && <p role="alert">{error}</p>}
      {editing && <label className="shortcut-check"><input type="checkbox" checked={launch}
        onChange={(event) => setLaunch(quickLogOnLaunch(event.target.checked))} />Open Quick Log on launch</label>}
      <div className="quick-feedback" aria-live="polite">
        {message}
        {latestUndo && <button className="today-button" onClick={() => void change(async () => {
          await entryRepository.remove(latestUndo.id)
          if (details?.entry?.id === latestUndo.id) setDetails(undefined)
          setUndo((previous) => previous.filter(({ id }) => id !== latestUndo.id))
          setMessage('Undid ' + latestUndo.title)
        })}>Undo {latestUndo.title}</button>}
      </div>
      {data && (editing || shortcuts.length === 0) && !form && (
        <button className="today-button" onClick={() => { setEditing(true); setForm('new') }}>Add shortcut</button>
      )}
      {form && <ShortcutForm
        key={form === 'new' ? form : form.id}
        shortcut={form === 'new' ? undefined : form}
        order={(shortcuts.at(-1)?.order ?? 0) + 1}
        onCancel={() => setForm(null)}
        onSave={async (value) => { await entryRepository.saveShortcut(value); setForm(null) }}
      />}
      {[...new Set(shortcuts.map(({ group }) => group))].map((group) => (
        <section className="shortcut-group" key={group} aria-label={group || 'Ungrouped shortcuts'}>
          {group && <h2>{group}</h2>}
          <div className="shortcut-grid">
            {shortcuts.filter((shortcut) => shortcut.group === group).map((shortcut, index, groupShortcuts) => {
              const category = categories.find(({ id }) => id === shortcut.categoryId)
              const field = category?.fields?.find(({ id }) => id === shortcut.fieldId)
              const unit = field ? fieldUnit(field) ?? '' : shortcut.unit
              const action = Object.hasOwn(quickActions, shortcut.actionId) ? quickActions[shortcut.actionId] : undefined
              const isTimer = action?.control === 'timer'
              const isSleep = action?.control === 'sleep'
              const timer = isTimer ? timers?.find(({ shortcutId }) => shortcutId === shortcut.id) : undefined
              const needsReview = timer && category?.fields?.some((field) => field.required &&
                !Object.hasOwn(timer.values ?? {}, field.id) && field.rating?.defaultValue === undefined)
              const observations = entries.filter((entry) => entry.categoryId === shortcut.categoryId &&
                (isSleep ? Boolean(entry.sleep) : isTimer ? !entry.sleep && Object.hasOwn(entry.values, durationFieldId) :
                  Object.hasOwn(entry.values, shortcut.fieldId) && (entry.units?.[shortcut.fieldId] ?? '') === unit))
              const timeOf = (entry: Entry) => entry.endedAt ?? entry.timestamp
              const last = observations.reduce<Entry | undefined>((latest, entry) =>
                !latest || timeOf(entry) > timeOf(latest) ? entry : latest, undefined)
              const total = action?.total?.(shortcut, observations.filter((entry) => entry.date === today))
              const lastValue = last?.values[shortcut.fieldId]
              const lastScale = last && last.ratingScales?.[shortcut.fieldId]
              const panel = details?.shortcutId === shortcut.id ? details : undefined
              const detailCategory = categories.find(({ id }) => id === (panel?.entry?.categoryId ?? timer?.categoryId)) ?? category
              const detailFields = detailCategory?.fields?.filter(({ id, type }) => !panel?.entry ||
                (id !== shortcut.fieldId && (isTimer || type === 'rating'))) ?? []
              return (
                <article className="shortcut-card" data-compact={shortcut.compact} key={shortcut.id}>
                  <h3 style={{ color: shortcut.color }}>{shortcut.icon} {shortcut.name}</h3>
                  <small>{category?.path.join(' / ') ?? 'Unknown category'}</small>
                  {total !== undefined && <p><strong>{total}</strong> {unit} today {shortcut.target !== undefined && '/ ' + shortcut.target}</p>}
                  {isTimer && <p><strong>{formatDuration(todayDurations.get(shortcut.categoryId) ?? 0)}</strong> today</p>}
                  {!isTimer && !isSleep && total === undefined && last && <p>Latest: {lastScale && typeof lastValue === 'number' ? ratingText(lastScale, lastValue) : String(lastValue)} {unit}</p>}
                  {(shortcut.showRecency ?? !shortcut.compact) && last && <small>Last logged {formatDistance(last.endedAt ?? last.timestamp, now, { addSuffix: true })}</small>}
                  {timer && <TimerClock timer={timer} />}
                  <div className="quick-controls">
                    {editing ? <>
                      <button className="today-button" onClick={() => setForm(shortcut)}>Configure</button>
                      {[-1, 1].map((offset) => <button key={offset} className="today-button" disabled={!groupShortcuts[index + offset]}
                        onClick={() => void change(() => entryRepository.reorderShortcuts(shortcut.id, groupShortcuts[index + offset].id))}>
                        {offset < 0 ? 'Move up' : 'Move down'}
                      </button>)}
                      <button className="today-button" onClick={() => void change(() => entryRepository.removeShortcut(shortcut.id))}>Remove shortcut</button>
                    </> : isSleep ? <SleepControls categoryId={shortcut.categoryId}
                      fields={category?.fields ?? []} latest={last} pending={data?.pendingSleep.find(({ categoryId }) => categoryId === shortcut.categoryId)}
                      offerDetails={shortcut.followUp} onLogged={(entry) => logged(shortcut, entry)} /> : isTimer ? <>
                      {!needsReview && <button className="today-button" disabled={!timers || Boolean(busyTimer)}
                        onClick={() => void toggleTimer(shortcut, Date.now(), timer)}>{timer ? 'Finish' : 'Start'}</button>}
                      {timer && <button className="today-button" onClick={() => setDetails({ shortcutId: shortcut.id, timerId: timer.id })}>Add details</button>}
                      {!timer && last && <button className="today-button" onClick={() => setDetails({ shortcutId: shortcut.id, entry: last })}>Add details</button>}
                    </> : action?.control === 'form' ?
                      <button className="today-button" onClick={() => setDetails({ shortcutId: shortcut.id })}>Log</button> :
                      <ActionControls shortcut={{ ...shortcut, unit }} field={field} onLog={(input) => log(shortcut, input)} />}
                  </div>
                  {!editing && panel && (!panel.timerId || timer?.id === panel.timerId) &&
                    <DetailsPanel key={panel.entry?.id ?? panel.timerId ?? 'new'} fields={detailFields}
                    entry={panel.entry ?? (panel.timerId ? timer : undefined)}
                    onClose={() => setDetails((current) => current === panel ? undefined : current)}
                    onSave={async (values: Record<string, FieldValue>, notes) => {
                      if (panel.timerId) {
                        await entryRepository.updateActiveTimerFields(panel.timerId, values, notes)
                        setMessage('Saved details for ' + shortcut.name)
                        return
                      }
                      if (!panel.entry) {
                        logged(shortcut, await entryRepository.logShortcut(shortcut, '', new Date(), values, notes))
                        return
                      }
                      await entryRepository.updateEntryDetails(panel.entry.id, detailFields.map(({ id }) => id), values, notes)
                      setMessage('Saved details for ' + shortcut.name)
                    }} />}
                </article>
              )
            })}
          </div>
        </section>
      ))}
    </main>
  )
}

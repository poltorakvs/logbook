import { useEffect, useState } from 'react'
import { Calendar } from './components/calendar/Calendar'
import { useLiveQuery } from 'dexie-react-hooks'
import { Navigation } from './components/navigation/Navigation'
import { currentSection } from './components/navigation/sections'
import { Settings } from './components/settings/Settings'
import { QuickLog } from './components/quick-log/QuickLog'
import { Timer } from './components/timer/Timer'
import { TimerClock } from './components/timer/TimerClock'
import { entryRepository } from './storage/repository'
import './App.css'

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  const [timerRetry, setTimerRetry] = useState(0)
  const timerState = useLiveQuery(async () => {
    try {
      return { timers: await entryRepository.activeTimers() }
    } catch {
      return { error: true }
    }
  }, [timerRetry])
  const timers = timerState?.timers
  const singleTimer = timers?.length === 1 ? timers[0] : undefined
  const [sectionHash, settingsPage] = hash.split('/')
  const section = currentSection(settingsPage !== undefined && sectionHash !== '#settings' ? '' : sectionHash)

  useEffect(() => {
    function onHashChange() {
      setHash(window.location.hash)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div className="app">
      <Navigation active={section.id} />
      {Boolean(timers?.length) && section.id !== 'timer' && (
        <div className="timer-banner">
          <a href="#timer">
            {singleTimer ? <>
              <span>{singleTimer.resumedAt === null ? 'Timer paused' : 'Timer running'}
                {singleTimer.title.trim() && ' · ' + singleTimer.title.trim()}</span>
              <TimerClock key={singleTimer.id} timer={singleTimer} />
            </> : <span>
              {timers?.filter(({ resumedAt }) => resumedAt !== null).length} running · {timers?.filter(({ resumedAt }) => resumedAt === null).length} paused
            </span>}
          </a>
        </div>
      )}
      <div hidden={section.id !== 'calendar'}><Calendar /></div>
      {section.id === 'quick-log' && <QuickLog />}
      {section.id === 'settings' && <Settings page={settingsPage} />}
      {section.id === 'timer' && (
        <Timer timers={timers} loadError={Boolean(timerState?.error)} onRetry={() => setTimerRetry((value) => value + 1)} />
      )}
      {section.id === 'analytics' && (
        <main className="content">
          <header className="page-header">
            <div><p className="brand">Logbook</p><h1>{section.label}</h1></div>
          </header>
          <p className="empty">{section.label} is planned for a later stage.</p>
        </main>
      )}
    </div>
  )
}

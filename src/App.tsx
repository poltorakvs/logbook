import { useEffect, useState } from 'react'
import { Calendar } from './components/calendar/Calendar'
import { useLiveQuery } from 'dexie-react-hooks'
import { Navigation } from './components/navigation/Navigation'
import { currentSection } from './components/navigation/sections'
import { Settings } from './components/settings/Settings'
import { QuickLog } from './components/quick-log/QuickLog'
import { Timer } from './components/timer/Timer'
import { TimerClock } from './components/timer/TimerClock'
import { Analytics } from './components/analytics/Analytics'
import { entryRepository } from './storage/repository'
import { usePwaStatus } from './pwa'
import './App.css'

export default function App() {
  const pwa = usePwaStatus()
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
  const [sectionHash, subpage] = hash.split('/')
  const section = currentSection(subpage !== undefined && !['#settings', '#analytics'].includes(sectionHash) ? '' : sectionHash)
  const analyticsCategory = new URLSearchParams(subpage).get('category') ?? undefined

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
      {pwa === 'update' && <div className="pwa-update" role="status">
        An update is ready. Save your changes, then close and reopen Logbook.
        {' '}<a href="#settings/install">Update details</a>
      </div>}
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
      {section.id === 'quick-log' && <QuickLog timers={timers} />}
      {section.id === 'settings' && <Settings page={subpage} />}
      {section.id === 'timer' && (
        <Timer timers={timers} loadError={Boolean(timerState?.error)} onRetry={() => setTimerRetry((value) => value + 1)} />
      )}
      {section.id === 'analytics' && <Analytics key={subpage} initialCategory={analyticsCategory} />}
    </div>
  )
}

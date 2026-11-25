import { useEffect, useState } from 'react'
import { elapsedTime, type ActiveTimer } from '../../core/timer'

export function TimerClock({ timer }: { timer: ActiveTimer }) {
  const [now, setNow] = useState(Date.now)
  const running = timer.resumedAt !== null
  useEffect(() => {
    if (!running) return
    const update = () => setNow(Date.now())
    const interval = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', update)
    }
  }, [running])

  const seconds = Math.floor(elapsedTime(timer, now) / 1000)
  return <span className="timer-clock">{[
    Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60,
  ].map((part) => String(part).padStart(2, '0')).join(':')}</span>
}

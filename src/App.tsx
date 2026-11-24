import { useEffect, useState } from 'react'
import { Calendar } from './components/calendar/Calendar'
import { Navigation } from './components/navigation/Navigation'
import { currentSection } from './components/navigation/sections'
import { Settings } from './components/settings/Settings'
import { QuickLog } from './components/quick-log/QuickLog'
import './App.css'

export default function App() {
  const [hash, setHash] = useState(() => window.location.hash)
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
      <div hidden={section.id !== 'calendar'}><Calendar /></div>
      {section.id === 'quick-log' && <QuickLog />}
      {section.id === 'settings' && <Settings page={settingsPage} />}
      {section.id !== 'calendar' && section.id !== 'quick-log' && section.id !== 'settings' && (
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

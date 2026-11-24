import { useEffect, useState } from 'react'
import { Calendar } from './components/calendar/Calendar'
import { Navigation } from './components/navigation/Navigation'
import { currentSection } from './components/navigation/sections'
import { CategorySettings } from './components/calendar/CategorySettings'
import { QuickLog } from './components/quick-log/QuickLog'
import './App.css'

export default function App() {
  const [section, setSection] = useState(currentSection)

  useEffect(() => {
    function onHashChange() {
      setSection(currentSection())
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div className="app">
      <Navigation active={section.id} />
      <div hidden={section.id !== 'calendar'}><Calendar /></div>
      {section.id === 'quick-log' && <QuickLog />}
      {section.id === 'settings' && <CategorySettings />}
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

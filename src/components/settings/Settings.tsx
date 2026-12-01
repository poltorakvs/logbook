import { BarChart3, ChevronRight, FolderTree, History, Moon } from 'lucide-react'
import { CategorySettings } from '../calendar/CategorySettings'
import { Timer } from 'lucide-react'
import { RecentActivity } from './RecentActivity'
import { SettingsBack } from './SettingsBack'
import { Backups } from './Backups'
import { Download } from 'lucide-react'
import { Smartphone } from 'lucide-react'
import { Install } from './Install'

const pages = [
  { id: 'categories', label: 'Categories', icon: FolderTree },
  { id: 'recent-activity', label: 'Recent Activity', icon: History },
  { id: 'timer-history', label: 'Timer History', icon: Timer },
  { id: 'backups', label: 'Backups', icon: Download },
  { id: 'install', label: 'Install & offline', icon: Smartphone },
  { id: 'theme', label: 'Theme', icon: Moon },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
] as const

export function Settings({ page }: { page?: string }) {
  if (page === 'categories') return <CategorySettings />
  if (page === 'backups') return <Backups />
  if (page === 'install') return <Install />
  if (page === 'recent-activity' || page === 'timer-history') {
    return <RecentActivity key={page} timersOnly={page === 'timer-history'} />
  }
  if (page === 'theme' || page === 'analytics') return (
    <main className="content quick-log">
      <SettingsBack />
      <header className="page-header"><h1>{page === 'theme' ? 'Theme' : 'Analytics'}</h1></header>
      {page === 'theme' ? (
        <fieldset aria-label="Available themes">
          <label className="settings-row">
            <Moon size={20} aria-hidden="true" />
            <span>Dark</span>
            <input type="radio" name="theme" value="dark" defaultChecked />
          </label>
        </fieldset>
      ) : <a className="today-button activity-link" href="#analytics">Open analytics</a>}
    </main>
  )

  return (
    <main className="content quick-log">
      <header className="page-header"><div><p className="brand">Logbook</p><h1>Settings</h1></div></header>
      <nav className="settings-menu" aria-label="Settings pages">
        {pages.map(({ id, label, icon: Icon }) => (
          <a className="settings-row" href={'#settings/' + id} key={id}>
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
            <ChevronRight size={18} aria-hidden="true" />
          </a>
        ))}
      </nav>
    </main>
  )
}

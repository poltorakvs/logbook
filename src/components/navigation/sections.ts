import { BarChart3, CalendarDays, Plus, Settings, Timer } from 'lucide-react'

import { readBackupPreferences, setPreference } from '../../storage/backupPreferences'

export const sections = [
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'quick-log', label: 'Quick Log', icon: Plus },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
] as const

export function currentSection(hash: string) {
  if (!hash && quickLogOnLaunch()) return sections[1]
  return sections.find(({ id }) => hash === '#' + id) ?? sections[0]
}

export function quickLogOnLaunch(value?: boolean) {
  try {
    if (value !== undefined) setPreference('quickLogOnLaunch', value)
    return readBackupPreferences().quickLogOnLaunch ?? false
  } catch {
    return false
  }
}

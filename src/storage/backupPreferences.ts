import { backupPreferencesSchema, type BackupPreferences } from '../core/backup.ts'

const legacyKeys = {
  analytics: 'logbook.analytics',
  overviewCategories: 'logbook.analytics.overviewCategories',
  quickLogOnLaunch: 'logbook.quickLogOnLaunch',
} as const
const preferenceKey = 'logbook.preferences'

export function readBackupPreferences(): BackupPreferences {
  try {
    const saved = localStorage.getItem(preferenceKey)
    if (saved !== null) {
      const result = backupPreferencesSchema.safeParse(JSON.parse(saved))
      if (result.success) return result.data
    }
  } catch {
    // Check legacy keys if the combined settings cannot be read.
  }
  const preferences: BackupPreferences = {}
  for (const name of Object.keys(legacyKeys) as (keyof BackupPreferences)[]) {
    try {
      const value = localStorage.getItem(legacyKeys[name])
      if (value === null) continue
      const result = backupPreferencesSchema.shape[name].safeParse(JSON.parse(value))
      if (result.success) Object.assign(preferences, { [name]: result.data })
    } catch {
      // Ignore malformed or unavailable local preferences.
    }
  }
  return preferences
}

export function restoreBackupPreferences(preferences: BackupPreferences) {
  localStorage.setItem(preferenceKey, JSON.stringify(preferences))
}

export function setPreference<K extends keyof BackupPreferences>(key: K, value: BackupPreferences[K]) {
  restoreBackupPreferences({ ...readBackupPreferences(), [key]: value })
}

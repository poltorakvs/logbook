import { useEffect, useRef, useState } from 'react'
import { parseBackup, type Backup, type ImportMode } from '../../core/backup'
import { readBackupPreferences, restoreBackupPreferences } from '../../storage/backupPreferences'
import { entryRepository } from '../../storage/repository'
import { SettingsBack } from './SettingsBack'

const errorText = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback

export function Backups() {
  const [download, setDownload] = useState<{ file: File; url: string }>()
  const [review, setReview] = useState<{ name: string; backup: Backup }>()
  const [mode, setMode] = useState<ImportMode>()
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const lock = useRef(false)
  const url = useRef<string>(undefined)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (url.current) URL.revokeObjectURL(url.current)
    }
  }, [])

  async function run(action: () => Promise<void>, fallback: string) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setStatus('')
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(errorText(cause, fallback))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  function prepare() {
    void run(async () => {
      const backup = await entryRepository.exportBackup(readBackupPreferences())
      const file = new File([JSON.stringify(backup, null, 2) + '\n'],
        'logbook-' + backup.exportedAt.slice(0, 19).replaceAll(':', '-') + 'Z.json', { type: 'application/json' })
      if (!mounted.current) return
      if (url.current) URL.revokeObjectURL(url.current)
      url.current = URL.createObjectURL(file)
      setDownload({ file, url: url.current })
      setStatus('Backup ready to save.')
    }, 'Could not prepare a backup.')
  }

  function inspect(file?: File) {
    if (!file) return
    setReview(undefined)
    setMode(undefined)
    setConfirmed(false)
    void run(async () => {
      const backup = parseBackup(await file.text())
      setReview({ name: file.name, backup })
    }, 'Could not read this file.')
  }

  function restore() {
    if (!review || !mode || (mode === 'replace' && !confirmed)) return
    void run(async () => {
      const { saved, skipped } = await entryRepository.importBackup(review.backup, mode)
      setReview(undefined)
      setMode(undefined)
      setConfirmed(false)
      setStatus(mode === 'merge' ? `Merged ${saved} records. Skipped ${skipped} existing or conflicting records.` :
        `Restored ${saved} records from the backup.`)
      if (mode === 'replace') {
        try {
          restoreBackupPreferences(review.backup.preferences)
        } catch {
          setError('Your records were restored. Browser preferences could not be fully restored.')
        }
      }
    }, 'Could not restore this backup.')
  }

  const canShare = download && navigator.canShare?.({ files: [download.file] })
  return <main className="content quick-log backups">
    <SettingsBack />
    <header className="page-header"><h1>Backups</h1></header>
    <section className="analytics-card">
      <h2>Export</h2>
      <p>Save a JSON copy outside this browser. Clearing site data or moving to a different site address can make your local records unavailable.</p>
      <p>The backup includes private entries and notes as readable text.</p>
      <div className="quick-controls">
        <button className="today-button" disabled={busy} onClick={prepare}>Prepare backup</button>
        {download && <a className="today-button activity-link" href={download.url} download={download.file.name}>Download JSON</a>}
        {download && canShare && <button className="today-button" onClick={() => {
          void navigator.share({ files: [download.file] }).catch((cause: unknown) => {
            if (!(cause instanceof DOMException && cause.name === 'AbortError')) setError('Could not open sharing. Try Download JSON.')
          })
        }}>Save or share…</button>}
      </div>
    </section>
    <section className="analytics-card">
      <h2>Import</h2>
      <label>Choose a Logbook JSON backup
        <input type="file" accept=".json,application/json" disabled={busy} onChange={(event) => {
          inspect(event.currentTarget.files?.[0])
          event.currentTarget.value = ''
        }} />
      </label>
      {review && <div className="backup-review">
        <p><strong>{review.name}</strong> · Version {review.backup.version}</p>
        <ul>
          <li>{review.backup.entries.length} entries</li>
          <li>{review.backup.categories.length} saved category definitions</li>
          <li>{review.backup.shortcuts.length} shortcuts</li>
          <li>{review.backup.activeTimers.length} active timers and {review.backup.pendingSleep.length} unfinished sleep sessions</li>
        </ul>
        <fieldset disabled={busy}>
          <legend>Restore mode</legend>
          <label className="shortcut-check"><input type="radio" name="restore-mode" checked={mode === 'merge'}
            onChange={() => { setMode('merge'); setConfirmed(false) }} />Merge and keep existing records and preferences</label>
          <label className="shortcut-check"><input type="radio" name="restore-mode" checked={mode === 'replace'}
            onChange={() => setMode('replace')} />Replace local records and preferences with this backup</label>
          {mode === 'replace' && <>
            <p>Export your current data first if you want a copy of records that will be removed.</p>
            <label className="shortcut-check"><input type="checkbox" checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)} />I confirm replacing the local data on this device</label>
          </>}
          <button className="today-button" disabled={!mode || (mode === 'replace' && !confirmed)} onClick={restore}>
            {mode === 'replace' ? 'Replace local data' : 'Merge backup'}
          </button>
        </fieldset>
      </div>}
    </section>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
  </main>
}

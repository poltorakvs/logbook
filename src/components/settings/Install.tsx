import { useState } from 'react'
import { checkPwaUpdate, usePwaStatus } from '../../pwa'
import { SettingsBack } from './SettingsBack'

const messages = {
  unavailable: 'Offline setup is available in the production build over HTTPS.',
  preparing: 'Preparing the app for offline use…',
  ready: 'Ready to open offline on this device.',
  update: 'An update is ready. Save any open changes, close all Logbook windows, then reopen the app.',
  error: 'Offline setup could not finish. Connect to the internet and try again.',
}

export function Install() {
  const status = usePwaStatus()
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')

  async function check() {
    setChecking(true)
    setMessage('')
    try {
      await checkPwaUpdate()
      setMessage('Update check finished.')
    } catch {
      setMessage('Could not check for updates. Check your connection and try again.')
    } finally {
      setChecking(false)
    }
  }

  return <main className="content quick-log">
    <SettingsBack />
    <header className="page-header"><h1>Install &amp; offline</h1></header>
    <section className="analytics-card install-card">
      <h2>Offline status</h2>
      <p role="status">{messages[status]}{message && ' ' + message}</p>
      {status !== 'unavailable' && status !== 'update' && <button className="today-button" disabled={checking || status === 'preparing'}
        onClick={() => void check()}>{checking ? 'Checking…' : status === 'error' ? 'Retry offline setup' : 'Check for updates'}</button>}
    </section>
    <section className="analytics-card install-card">
      <h2>On iPhone</h2>
      <p>Open Logbook in Safari. From the Share menu, choose Add to Home Screen and turn on Open as Web App if shown.</p>
      <p>Open Logbook from its icon while online once. Wait for offline status to show that it’s ready.</p>
    </section>
  </main>
}

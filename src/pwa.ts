import { useSyncExternalStore } from 'react'

type Status = 'unavailable' | 'preparing' | 'ready' | 'update' | 'error'
const supported = import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator
let status: Status = supported ? 'preparing' : 'unavailable'
let registration: ServiceWorkerRegistration | undefined
const listeners = new Set<() => void>()

function publish(next: Status) {
  if (status === next) return
  status = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function usePwaStatus() {
  return useSyncExternalStore(subscribe, () => status)
}

export async function registerPwa() {
  if (!supported) return
  try {
    registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI), { updateViaCache: 'none' })
    const current = registration
    const observed = new WeakSet<ServiceWorker>()
    const refresh = () => {
      if (current.waiting && current.active) publish('update')
      else if (current.active?.state === 'activated') publish('ready')
      else if (current.installing || current.waiting || current.active) publish('preparing')
      else publish('error')
    }
    function watch() {
      for (const worker of [current.installing, current.waiting, current.active]) {
        if (!worker || observed.has(worker)) continue
        observed.add(worker)
        worker.addEventListener('statechange', watch)
      }
      refresh()
    }
    current.addEventListener('updatefound', watch)
    watch()
  } catch {
    publish('error')
  }
}

export async function checkPwaUpdate() {
  if (!registration) {
    await registerPwa()
    if (status === 'error') throw new Error('Offline setup failed.')
    return
  }
  await registration.update()
}

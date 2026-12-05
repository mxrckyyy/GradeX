export type UpdateAvailableHandler = (applyUpdate: () => void) => void

export type RegisterSWOptions = {
  onUpdateAvailable?: UpdateAvailableHandler
  onRegistered?: () => void
  onRegisterError?: (error: unknown) => void
}

const RELOAD_FLAG = 'gradex-sw-reloaded'
const UPDATE_CHECK_MIN_MS = 60_000

export function registerServiceWorker(options: RegisterSWOptions = {}): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (!import.meta.env.PROD) return

  window.addEventListener('load', () => {
    void doRegister(options)
  })
}

async function doRegister(options: RegisterSWOptions): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    options.onRegistered?.()

    let currentWaiting: ServiceWorker | null = registration.waiting ?? null
    let activationRequestedFor: ServiceWorker | null = null
    let lastUpdateCheck = 0
    let refreshing = false
    const trackedWaiting = new WeakSet<ServiceWorker>()

    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('gradex-pwa') : null

    const postChannel = (message: { type: 'apply-update' | 'update-applied' }) => {
      try { channel?.postMessage(message) } catch { /* ignore */ }
    }

    const clearActivationIfMatches = (worker: ServiceWorker | null) => {
      if (worker && activationRequestedFor === worker) {
        activationRequestedFor = null
      }
    }

    const getWaitingWorker = (): ServiceWorker | null => registration.waiting ?? currentWaiting

    const requestApplyUpdate = (source: 'local' | 'remote') => {
      const waiting = getWaitingWorker()
      if (!waiting) return
      // Never activate during first-install/no-controller scenarios.
      if (!navigator.serviceWorker.controller) return
      if (activationRequestedFor === waiting) return
      // If a previous activation was tied to a worker that is no longer the current waiting worker,
      // allow the new waiting worker to proceed (stale request/state).
      activationRequestedFor = waiting
      if (source === 'local') {
        postChannel({ type: 'apply-update' })
      }
      try {
        waiting.postMessage({ type: 'SKIP_WAITING' })
      } catch {
        clearActivationIfMatches(waiting)
      }
    }

    const trackWaitingWorker = (worker: ServiceWorker | null) => {
      if (!worker || trackedWaiting.has(worker)) return
      trackedWaiting.add(worker)
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant') {
          if (currentWaiting === worker) currentWaiting = null
          clearActivationIfMatches(worker)
        }
        // When activated, controllerchange will handle reload; keep state aligned.
        if (worker.state === 'activated') {
          clearActivationIfMatches(worker)
        }
      })
    }

    const notifyWaiting = (reg: ServiceWorkerRegistration) => {
      const waiting = reg.waiting
      if (!waiting) return
      // Don't prompt if there's no controller yet (first install).
      if (!navigator.serviceWorker.controller) return
      currentWaiting = waiting
      trackWaitingWorker(waiting)
      options.onUpdateAvailable?.(() => requestApplyUpdate('local'))
    }

    // If an update is already waiting (e.g. after refresh)
    trackWaitingWorker(currentWaiting)
    notifyWaiting(registration)

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed') {
          notifyWaiting(registration)
        }
        if (installing.state === 'redundant') {
          if (currentWaiting === installing) currentWaiting = null
          clearActivationIfMatches(installing)
        }
      })
    })

    const checkForUpdate = async (force = false) => {
      if (!navigator.onLine) return
      const now = Date.now()
      if (!force && now - lastUpdateCheck < UPDATE_CHECK_MIN_MS) return
      lastUpdateCheck = now
      try {
        await registration.update()
      } catch {
        // Ignore update check failures (offline/transient). Normal app use continues.
      }
    }

    // Explicit initial check (safe/throttled by browser too).
    void checkForUpdate(true)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkForUpdate(false)
    }
    const onFocus = () => { void checkForUpdate(false) }
    const onOnline = () => { void checkForUpdate(true) }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', onOnline)

    channel?.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { type?: string } | null
      if (!data || typeof data !== 'object') return
      if (data.type === 'apply-update') {
        // Another tab requested activation after explicit user confirmation there.
        // If this tab has no waiting worker, do not lock activation state.
        requestApplyUpdate('remote')
      }
      if (data.type === 'update-applied') {
        // Another tab already handled reload; allow this tab's controllerchange guard to proceed normally.
      }
    })

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      // Guard against reload loops.
      if (sessionStorage.getItem(RELOAD_FLAG) === '1') {
        sessionStorage.removeItem(RELOAD_FLAG)
        return
      }
      refreshing = true
      sessionStorage.setItem(RELOAD_FLAG, '1')
      postChannel({ type: 'update-applied' })
      window.location.reload()
    })
  } catch (error) {
    options.onRegisterError?.(error)
    console.error('[Gradex] Service worker registration failed:', error)
  }
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

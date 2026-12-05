export type UpdateAvailableHandler = (applyUpdate: () => void) => void

export type RegisterSWOptions = {
  onUpdateAvailable?: UpdateAvailableHandler
  onRegistered?: () => void
  onRegisterError?: (error: unknown) => void
}

const RELOAD_FLAG = 'gradex-sw-reloaded'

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

    const notifyWaiting = (reg: ServiceWorkerRegistration) => {
      const waiting = reg.waiting
      if (!waiting) return
      // Don't prompt if there's no controller yet (first install) - no existing version to update from.
      if (!navigator.serviceWorker.controller) return
      options.onUpdateAvailable?.(() => {
        waiting.postMessage({ type: 'SKIP_WAITING' })
      })
    }

    // If an update is already waiting (e.g. after refresh)
    notifyWaiting(registration)

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing
      if (!installing) return
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed') {
          notifyWaiting(registration)
        }
      })
    })

    let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      // Guard against reload loops.
      if (sessionStorage.getItem(RELOAD_FLAG) === '1') {
        sessionStorage.removeItem(RELOAD_FLAG)
        return
      }
      refreshing = true
      sessionStorage.setItem(RELOAD_FLAG, '1')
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

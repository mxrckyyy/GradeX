import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type PwaStatus = {
  isOnline: boolean
  showOnline: boolean
  updateAvailable: boolean
  applyUpdate: (() => void) | null
  canInstall: boolean
  isStandalone: boolean
  promptInstall: () => Promise<void>
  dismissInstall: () => void
}

export function usePwaStatus(): PwaStatus {
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [showOnline, setShowOnline] = useState(false)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null)
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installDismissed, setInstallDismissed] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean }
    const computeStandalone = () => window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
    setIsStandalone(computeStandalone())

    const onOffline = () => {
      setIsOnline(false)
      setShowOnline(false)
    }
    const onOnline = () => {
      setIsOnline(true)
      setShowOnline(true)
      window.setTimeout(() => setShowOnline(false), 2500)
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ applyUpdate: () => void }>).detail
      if (!detail?.applyUpdate) return
      setApplyUpdate(() => detail.applyUpdate)
      setUpdateAvailable(true)
    }
    window.addEventListener('gradex:pwa-update', onUpdate as EventListener)

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      if (computeStandalone()) return
      setInstallEvent(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstallEvent(null)
      setInstallDismissed(false)
      setIsStandalone(true)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('gradex:pwa-update', onUpdate as EventListener)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const promptInstall = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    try {
      await installEvent.userChoice
    } finally {
      // Browser will fire appinstalled on accept; either way don't keep stale prompt.
      setInstallEvent(null)
    }
  }

  return {
    isOnline,
    showOnline,
    updateAvailable,
    applyUpdate,
    canInstall: !!installEvent && !installDismissed && !isStandalone,
    isStandalone,
    promptInstall,
    dismissInstall: () => setInstallDismissed(true),
  }
}

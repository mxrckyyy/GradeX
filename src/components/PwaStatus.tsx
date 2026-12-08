import { Download, RefreshCw, WifiOff, X } from 'lucide-react'
import { usePwaStatus } from '../pwa/usePwaStatus'
import { Button } from './ui'

export function PwaStatus() {
  const { isOnline, showOnline, updateAvailable, applyUpdate, canInstall, promptInstall, dismissInstall } = usePwaStatus()

  const showOffline = !isOnline
  const showUpdate = updateAvailable && !!applyUpdate
  const showInstall = canInstall && !showUpdate // avoid clutter; update takes priority

  if (!showOffline && !showOnline && !showUpdate && !showInstall) return null

  return (
    <div className="pwa-status-wrap" aria-label="Application status">
      {showOffline ? (
        <div className="pwa-banner" role="status" aria-live="polite">
          <WifiOff size={15} aria-hidden="true" />
          <span>You're offline. Gradex can still be used on this device.</span>
        </div>
      ) : null}

      {showOnline ? (
        <div className="pwa-banner pwa-banner-online" role="status" aria-live="polite">
          <span>Back online.</span>
        </div>
      ) : null}

      {showUpdate ? (
        <div className="pwa-banner pwa-banner-update" role="status" aria-live="polite">
          <RefreshCw size={15} aria-hidden="true" />
          <span style={{ flex: 1 }}>A new version of Gradex is ready.</span>
          <Button size="sm" variant="primary" onClick={() => applyUpdate()}>
            Refresh to update
          </Button>
        </div>
      ) : null}

      {showInstall ? (
        <div className="pwa-banner" role="status" aria-live="polite">
          <Download size={15} aria-hidden="true" />
          <span style={{ flex: 1 }}>Install Gradex for quick offline access.</span>
          <Button size="sm" variant="secondary" onClick={() => void promptInstall()}>Install</Button>
          <button type="button" className="pwa-dismiss" aria-label="Dismiss install message" title="Dismiss" onClick={dismissInstall}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <style>{`
        .pwa-status-wrap {
          display: grid;
          gap: 10px;
          margin-bottom: 16px;
        }
        .pwa-banner {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid rgba(139, 92, 246, 0.22);
          background: rgba(21, 18, 30, 0.92);
          color: var(--color-text-secondary);
          font-size: 13px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.2);
        }
        .pwa-banner-online { border-color: rgba(74, 222, 128, 0.25); }
        .pwa-banner-update { border-color: rgba(139, 92, 246, 0.35); color: var(--color-text); }
        .pwa-dismiss {
          background: transparent;
          border: none;
          color: var(--color-text-muted);
          cursor: pointer;
          min-width: 44px;
          min-height: 44px;
          padding: 10px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .pwa-dismiss:hover { color: var(--color-text); background: rgba(255,255,255,0.04); }
        @media (max-width: 640px) {
          .pwa-banner { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  )
}

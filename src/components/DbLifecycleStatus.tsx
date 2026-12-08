import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useDbLifecycleStatus } from '../hooks/useDbLifecycleStatus'
import { Button } from './ui'

type BannerCopy = {
  title: string
  message: string
  actionLabel: string
  role: 'status' | 'alert'
}

function getCopy(state: 'blocked' | 'versionchange' | 'closed'): BannerCopy {
  switch (state) {
    case 'blocked':
      return {
        title: 'Gradex is waiting for the database',
        message: 'Another Gradex tab or window may be keeping the local database busy. Close other Gradex tabs, then reload this page.',
        actionLabel: 'Reload page',
        role: 'alert',
      }
    case 'versionchange':
      return {
        title: 'Gradex needs a quick reload',
        message: "Another tab updated Gradex's local database. Reload the page to reconnect safely.",
        actionLabel: 'Reload page',
        role: 'status',
      }
    case 'closed':
      return {
        title: 'Database connection closed',
        message: 'Gradex lost the local database connection. Reload this page to reconnect. Your saved data stays on this device.',
        actionLabel: 'Reload page',
        role: 'status',
      }
  }
}

export function reloadCurrentPage(): void {
  if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
    window.location.reload()
  }
}

export function DbLifecycleStatusBanner() {
  const { state } = useDbLifecycleStatus()

  if (state === 'ready') return null

  const copy = getCopy(state)

  return (
    <div className="pwa-status-wrap" aria-label="Database status">
      <div className={`pwa-banner ${state === 'blocked' ? 'pwa-banner-db-blocked' : 'pwa-banner-update'}`} role={copy.role} aria-live={copy.role === 'alert' ? 'assertive' : 'polite'}>
        <AlertTriangle size={15} aria-hidden="true" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, color: 'var(--color-text)', marginBottom: 2 }}>{copy.title}</div>
          <div>{copy.message}</div>
        </div>
        <Button size="sm" variant="secondary" onClick={reloadCurrentPage} aria-label={copy.actionLabel}>
          <RefreshCw size={14} aria-hidden="true" />
          {copy.actionLabel}
        </Button>
      </div>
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
        .pwa-banner-update { border-color: rgba(139, 92, 246, 0.35); color: var(--color-text); }
        .pwa-banner-db-blocked {
          border-color: rgba(251, 191, 36, 0.35);
          color: var(--color-text-secondary);
        }
        @media (max-width: 640px) {
          .pwa-banner { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  )
}

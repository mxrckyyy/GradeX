import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Home, BookOpen, BarChart3, User, GraduationCap } from 'lucide-react'
import { cn } from '../lib/utils'
import { PwaStatus } from './PwaStatus'
import { DbLifecycleStatusBanner } from './DbLifecycleStatus'

const navItems = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: User },
]

export function Layout() {
  const location = useLocation()
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      {/* Desktop side nav */}
      <aside className="desktop-nav" aria-label="Primary navigation">
        <div style={{ padding: '8px 8px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', marginBottom: 28 }}>
            <div style={{ width: 38, height: 38, borderRadius: 12, background: 'linear-gradient(135deg,#8B5CF6,#6D28D9)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(139,92,246,0.28)' }}>
              <GraduationCap size={20} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.01em' }}>Gradex</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 3 }}>Grades. Progress. Simplified.</div>
            </div>
          </div>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {navItems.map((item) => {
              const Icon = item.icon
              const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={cn('side-nav-link', active && 'side-nav-link-active')}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>
        <div style={{ marginTop: 'auto', padding: 20, borderTop: '1px solid var(--color-border)' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Local-first v1</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }}>Your data stays on this device</div>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0 }}>
        <main className="main-content" id="main-content" tabIndex={-1}>
          <div className="page-wrap">
            <PwaStatus />
            <DbLifecycleStatusBanner />
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile floating bottom nav */}
      <nav className="mobile-nav" aria-label="Primary navigation">
        <div className="mobile-nav-pill">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn('mobile-nav-item', active && 'mobile-nav-item-active')}
                aria-current={active ? 'page' : undefined}
              >
                <span className={cn('mobile-nav-icon-wrap', active && 'mobile-nav-icon-wrap-active')}>
                  <Icon size={20} />
                </span>
                <span className="mobile-nav-label">{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>

      <style>{`
        .desktop-nav {
          display: none;
          width: 260px;
          flex-shrink: 0;
          border-right: 1px solid var(--color-border);
          background: rgba(12, 10, 18, 0.7);
          padding: 20px 12px;
          position: sticky;
          top: 0;
          height: 100vh;
          flex-direction: column;
        }
        @media (min-width: 1024px) {
          .desktop-nav { display: flex; }
          .mobile-nav { display: none !important; }
          .main-content { padding-bottom: 40px; }
        }
        .side-nav-link {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 12px;
          color: var(--color-text-secondary);
          font-size: 14px;
          font-weight: 600;
          transition: background-color 160ms ease, color 160ms ease;
        }
        .side-nav-link:hover { background: rgba(255,255,255,0.04); color: var(--color-text); }
        .side-nav-link-active { background: rgba(139,92,246,0.14); color: var(--color-text); box-shadow: inset 0 0 0 1px rgba(139,92,246,0.18); }
        .side-nav-link-active svg { color: var(--color-accent-soft); }

        .mobile-nav {
          position: fixed;
          left: 16px;
          right: 16px;
          bottom: max(12px, env(safe-area-inset-bottom));
          z-index: 50;
          display: flex;
          justify-content: center;
          pointer-events: none;
        }
        .mobile-nav-pill {
          pointer-events: auto;
          width: min(100%, 420px);
          min-height: 68px;
          background: rgba(21, 18, 30, 0.92);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(139, 92, 246, 0.2);
          box-shadow: var(--shadow-nav);
          border-radius: 999px;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          align-items: center;
          padding: 8px 10px;
          gap: 4px;
        }
        .mobile-nav-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          min-height: 52px;
          border-radius: 14px;
          color: var(--color-text-muted);
          text-decoration: none;
          padding: 4px 2px;
        }
        .mobile-nav-item-active { color: var(--color-text); }
        .mobile-nav-icon-wrap {
          width: 34px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          transition: background-color 160ms ease, color 160ms ease;
        }
        .mobile-nav-icon-wrap-active {
          background: rgba(139, 92, 246, 0.18);
          color: var(--color-accent-soft);
        }
        .mobile-nav-label {
          font-size: 11px;
          font-weight: 600;
          line-height: 1;
        }
      `}</style>
    </div>
  )
}

import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { DbLifecycleEvent } from '../db/client'

const state: { current: DbLifecycleEvent } = { current: { state: 'ready' } }

vi.mock('../hooks/useDbLifecycleStatus', () => ({
  useDbLifecycleStatus: () => state.current,
}))

import { DbLifecycleStatusBanner, reloadCurrentPage } from './DbLifecycleStatus'

afterEach(() => {
  state.current = { state: 'ready' }
  vi.restoreAllMocks()
})

describe('DbLifecycleStatusBanner', () => {
  it('renders nothing when database is ready', () => {
    state.current = { state: 'ready' }
    const html = renderToStaticMarkup(<DbLifecycleStatusBanner />)
    expect(html).toBe('')
  })

  it('renders blocked guidance and reload action', () => {
    state.current = { state: 'blocked', message: 'blocked' }
    const html = renderToStaticMarkup(<DbLifecycleStatusBanner />)
    expect(html).toContain('Gradex is waiting for the database')
    expect(html).toContain('Close other Gradex tabs')
    expect(html).toContain('Reload page')
    expect(html).toContain('role="alert"')
    expect(html).toContain('aria-live="assertive"')
  })

  it('renders versionchange guidance', () => {
    state.current = { state: 'versionchange' }
    const html = renderToStaticMarkup(<DbLifecycleStatusBanner />)
    expect(html).toContain('Gradex needs a quick reload')
    expect(html).toContain('Another tab updated Gradex')
    expect(html).toContain('local database. Reload the page to reconnect safely.')
    expect(html).toContain('Reload page')
    expect(html).toContain('role="status"')
  })

  it('renders closed guidance', () => {
    state.current = { state: 'closed' }
    const html = renderToStaticMarkup(<DbLifecycleStatusBanner />)
    expect(html).toContain('Database connection closed')
    expect(html).toContain('Your saved data stays on this device')
    expect(html).toContain('Reload page')
  })

  it('reloadCurrentPage calls window.location.reload when available', () => {
    const reload = vi.fn()
    const originalWindow = globalThis.window
    Object.defineProperty(globalThis, 'window', {
      value: { location: { reload } },
      configurable: true,
      writable: true,
    })

    try {
      reloadCurrentPage()
      expect(reload).toHaveBeenCalledTimes(1)
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      })
    }
  })
})

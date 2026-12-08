import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { DbLifecycleEvent } from '../db/client'

const { getDbLifecycleStatus, subscribeDbLifecycle } = vi.hoisted(() => ({
  getDbLifecycleStatus: vi.fn<() => DbLifecycleEvent>(() => ({ state: 'ready' })),
  subscribeDbLifecycle: vi.fn(() => vi.fn()),
}))

vi.mock('../db/client', () => ({
  getDbLifecycleStatus,
  subscribeDbLifecycle,
}))

import { useDbLifecycleStatus } from './useDbLifecycleStatus'

function Harness() {
  const status = useDbLifecycleStatus()
  return <div data-state={status.state}>{status.message ?? ''}</div>
}

afterEach(() => {
  vi.clearAllMocks()
  subscribeDbLifecycle.mockReturnValue(vi.fn())
})

describe('useDbLifecycleStatus', () => {
  it('initializes from the current lifecycle status', () => {
    getDbLifecycleStatus.mockReturnValue({ state: 'blocked', message: 'Close other tabs' })
    const html = renderToStaticMarkup(<Harness />)
    expect(html).toContain('data-state="blocked"')
    expect(html).toContain('Close other tabs')
  })

  it('returns ready by default', () => {
    getDbLifecycleStatus.mockReturnValue({ state: 'ready' })
    const html = renderToStaticMarkup(<Harness />)
    expect(html).toContain('data-state="ready"')
  })
})

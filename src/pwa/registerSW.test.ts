import { describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './registerSW'

describe('registerServiceWorker', () => {
  it('does nothing when service workers are unsupported', () => {
    const original = (navigator as any).serviceWorker
    // @ts-ignore - test removes capability
    delete (navigator as any).serviceWorker
    expect(() => registerServiceWorker({})).not.toThrow()
    if (original) (navigator as any).serviceWorker = original
  })

  it('does not register outside production mode', () => {
    const register = vi.fn()
    Object.defineProperty(navigator, 'serviceWorker', { value: { register }, configurable: true })
    registerServiceWorker({})
    // In test env import.meta.env.PROD is false.
    expect(register).not.toHaveBeenCalled()
  })
})

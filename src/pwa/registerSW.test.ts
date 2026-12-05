import { afterEach, describe, expect, it, vi } from 'vitest'

const originalNavigator = globalThis.navigator
const originalWindow = (globalThis as any).window
const originalDocument = (globalThis as any).document
const originalBroadcastChannel = (globalThis as any).BroadcastChannel
const originalSessionStorage = (globalThis as any).sessionStorage

function setupEnv(opts: { prod: boolean; controller?: any; waiting?: any; online?: boolean; broadcastChannel?: boolean }) {
  vi.resetModules()
  vi.stubEnv('PROD', opts.prod)
  vi.stubEnv('DEV', !opts.prod)

  const listeners: Record<string, Function[]> = {}
  const docListeners: Record<string, Function[]> = {}
  const win = {
    addEventListener: (type: string, cb: Function) => { (listeners[type] ??= []).push(cb) },
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
    location: { reload: vi.fn() },
    matchMedia: vi.fn(() => ({ matches: false })),
    sessionStorage: { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() },
  }
  const doc = {
    visibilityState: 'visible',
    addEventListener: (type: string, cb: Function) => { (docListeners[type] ??= []).push(cb) },
    removeEventListener: vi.fn(),
  }

  const reg: any = {
    waiting: opts.waiting ?? null,
    installing: null,
    update: vi.fn(async () => {}),
    addEventListener: vi.fn(),
  }
  const swContainer: any = {
    controller: opts.controller ?? null,
    register: vi.fn(async () => reg),
    addEventListener: vi.fn(),
  }

  const channels: any[] = []
  class MockBroadcastChannel {
    name: string
    listeners: Record<string, Function[]> = {}
    postMessage = vi.fn()
    close = vi.fn()
    constructor(name: string) { this.name = name; channels.push(this) }
    addEventListener(type: string, cb: Function) { (this.listeners[type] ??= []).push(cb) }
  }

  Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker: swContainer, onLine: opts.online ?? true, standalone: false }, configurable: true })
  ;(globalThis as any).window = win
  ;(globalThis as any).document = doc
  if (opts.broadcastChannel === false) {
    delete (globalThis as any).BroadcastChannel
  } else {
    ;(globalThis as any).BroadcastChannel = MockBroadcastChannel
  }
  ;(globalThis as any).CustomEvent = class { type: string; detail: any; constructor(type: string, init?: any){ this.type=type; this.detail=init?.detail } }
  ;(globalThis as any).sessionStorage = win.sessionStorage
  return { listeners, docListeners, reg, swContainer, win, channels }
}

async function flush() { await Promise.resolve(); await Promise.resolve(); }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  Object.defineProperty(globalThis, 'navigator', { value: originalNavigator, configurable: true })
  ;(globalThis as any).window = originalWindow
  ;(globalThis as any).document = originalDocument
  ;(globalThis as any).BroadcastChannel = originalBroadcastChannel
  ;(globalThis as any).sessionStorage = originalSessionStorage
})

describe('registerServiceWorker', () => {
  it('does nothing when service workers are unsupported', async () => {
    vi.resetModules()
    vi.stubEnv('PROD', true)
    const { registerServiceWorker } = await import('./registerSW')
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true })
    ;(globalThis as any).window = { addEventListener: vi.fn() }
    expect(() => registerServiceWorker({})).not.toThrow()
  })

  it('does not register outside production mode', async () => {
    const { reg, listeners } = setupEnv({ prod: false })
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({})
    // load handler never registered in non-prod
    expect(listeners.load).toBeUndefined()
    expect(reg.update).not.toHaveBeenCalled()
  })

  it('does not prompt on first install (no controller) but checks for updates', async () => {
    const waiting = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg, swContainer } = setupEnv({ prod: true, controller: null, waiting, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()
    expect(swContainer.register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
    expect(onUpdateAvailable).not.toHaveBeenCalled()
    expect(reg.update).toHaveBeenCalledTimes(1)
  })

  it('prompts when waiting worker exists with controller and sends SKIP_WAITING only on explicit apply', async () => {
    const waiting: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg } = setupEnv({ prod: true, controller: {}, waiting, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1)
    expect(waiting.postMessage).not.toHaveBeenCalled()
    const applyUpdate = onUpdateAvailable.mock.calls[0][0]
    applyUpdate()
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    // duplicate activation request should not post again
    applyUpdate()
    expect(waiting.postMessage).toHaveBeenCalledTimes(1)
    expect(reg.update).toHaveBeenCalled()
  })

  it('checks for updates on focus/visibility/online and throttles', async () => {
    const { listeners, docListeners, reg } = setupEnv({ prod: true, controller: {}, waiting: null, online: true })
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({})
    for (const cb of listeners.load ?? []) await cb()
    await flush()
    const callsAfterInit = reg.update.mock.calls.length
    // first focus should be throttled by MIN interval (init already checked)
    for (const cb of listeners.focus ?? []) cb()
    await flush()
    expect(reg.update.mock.calls.length).toBe(callsAfterInit)
    // online forces check
    for (const cb of listeners.online ?? []) cb()
    await flush()
    expect(reg.update.mock.calls.length).toBe(callsAfterInit + 1)
    // visibility visible calls check (may be throttled depending on timing; just ensure no throw)
    for (const cb of docListeners.visibilitychange ?? []) cb()
    await flush()
    expect(reg.update.mock.calls.length).toBeGreaterThanOrEqual(callsAfterInit + 1)
  })

  it('handles updatefound installed worker and redundant worker safely', async () => {
    const installing: any = { state: 'installing', addEventListener: vi.fn() }
    const waiting: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg, swContainer } = setupEnv({ prod: true, controller: {}, waiting: null, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()
    // simulate updatefound
    reg.installing = installing
    const updateFoundCb = reg.addEventListener.mock.calls.find((c: any[]) => c[0] === 'updatefound')?.[1]
    updateFoundCb?.()
    const stateCb = installing.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    installing.state = 'installed'
    reg.waiting = waiting
    stateCb?.()
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1)
    // redundant should not throw
    installing.state = 'redundant'
    stateCb?.()
    expect(swContainer.register).toHaveBeenCalled()
  })

  it('releases activation state when waiting worker becomes redundant so a later worker can activate', async () => {
    const waiting1: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const waiting2: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg } = setupEnv({ prod: true, controller: {}, waiting: waiting1, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    const apply1 = onUpdateAvailable.mock.calls[0][0]
    apply1()
    expect(waiting1.postMessage).toHaveBeenCalledTimes(1)

    // waiting1 becomes redundant before activation completes
    waiting1.state = 'redundant'
    const waiting1StateCb = waiting1.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    waiting1StateCb?.()

    // a newer waiting worker is discovered
    reg.waiting = waiting2
    reg.installing = { state: 'installed', addEventListener: vi.fn() } as any
    // simulate notify via updatefound-installed path
    const updateFoundCb = reg.addEventListener.mock.calls.find((c: any[]) => c[0] === 'updatefound')?.[1]
    const installing: any = { state: 'installing', addEventListener: vi.fn() }
    reg.installing = installing
    updateFoundCb?.()
    const installingStateCb = installing.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    installing.state = 'installed'
    installingStateCb?.()

    expect(onUpdateAvailable).toHaveBeenCalledTimes(2)
    const apply2 = onUpdateAvailable.mock.calls[1][0]
    apply2()
    expect(waiting2.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('does not permanently lock activation when apply-update message arrives without a waiting worker', async () => {
    const waitingLater: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg, channels } = setupEnv({ prod: true, controller: {}, waiting: null, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    // remote apply-update arrives but there is no waiting worker
    const channel = channels[0]
    const msgCb = channel.listeners.message?.[0]
    msgCb?.({ data: { type: 'apply-update' } })
    expect(onUpdateAvailable).not.toHaveBeenCalled()

    // later a valid waiting worker appears and can still be activated
    reg.waiting = waitingLater
    const installing: any = { state: 'installing', addEventListener: vi.fn() }
    reg.installing = installing
    const updateFoundCb = reg.addEventListener.mock.calls.find((c: any[]) => c[0] === 'updatefound')?.[1]
    updateFoundCb?.()
    const installingStateCb = installing.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    installing.state = 'installed'
    installingStateCb?.()
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1)
    const apply = onUpdateAvailable.mock.calls[0][0]
    apply()
    expect(waitingLater.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('remote apply-update activates current waiting worker without rebroadcasting', async () => {
    const waiting: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, channels } = setupEnv({ prod: true, controller: {}, waiting, online: true })
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({})
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    const channel = channels[0]
    const msgCb = channel.listeners.message?.[0]
    msgCb?.({ data: { type: 'apply-update' } })
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    // no local user action -> should not post apply-update back
    const applyMessages = channel.postMessage.mock.calls.filter((c: any[]) => c[0]?.type === 'apply-update')
    expect(applyMessages).toHaveLength(0)
  })

  it('stale worker redundancy does not clear activation state for a newer waiting worker', async () => {
    const waiting1: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const waiting2: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners, reg } = setupEnv({ prod: true, controller: {}, waiting: waiting1, online: true })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    // first worker prompted but not applied
    const apply1 = onUpdateAvailable.mock.calls[0][0]
    expect(typeof apply1).toBe('function')

    // promote waiting2 as the current waiting worker
    reg.waiting = waiting2
    const installing: any = { state: 'installing', addEventListener: vi.fn() }
    reg.installing = installing
    const updateFoundCb = reg.addEventListener.mock.calls.find((c: any[]) => c[0] === 'updatefound')?.[1]
    updateFoundCb?.()
    const installingStateCb = installing.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    installing.state = 'installed'
    installingStateCb?.()
    const apply2 = onUpdateAvailable.mock.calls[1][0]
    apply2()
    expect(waiting2.postMessage).toHaveBeenCalledTimes(1)

    // old waiting1 goes redundant after new one requested; should not affect waiting2
    waiting1.state = 'redundant'
    const waiting1StateCb = waiting1.addEventListener.mock.calls.find((c: any[]) => c[0] === 'statechange')?.[1]
    waiting1StateCb?.()

    // duplicate apply for waiting2 should still be blocked (state not cleared by stale worker)
    apply2()
    expect(waiting2.postMessage).toHaveBeenCalledTimes(1)
  })

  it('works safely when BroadcastChannel is unavailable', async () => {
    const waiting: any = { postMessage: vi.fn(), addEventListener: vi.fn(), state: 'installed' }
    const { listeners } = setupEnv({ prod: true, controller: {}, waiting, online: true, broadcastChannel: false })
    const onUpdateAvailable = vi.fn()
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({ onUpdateAvailable })
    for (const cb of listeners.load ?? []) await cb()
    await flush()
    expect(onUpdateAvailable).toHaveBeenCalledTimes(1)
    const apply = onUpdateAvailable.mock.calls[0][0]
    expect(() => apply()).not.toThrow()
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })

  it('reloads once on controllerchange and guards duplicate reloads', async () => {
    const { listeners, swContainer, win } = setupEnv({ prod: true, controller: {}, waiting: null, online: true })
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({})
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    const controllerChangeCb = swContainer.addEventListener.mock.calls.find((c: any[]) => c[0] === 'controllerchange')?.[1]
    controllerChangeCb?.()
    expect(win.sessionStorage.setItem).toHaveBeenCalledWith('gradex-sw-reloaded', '1')
    expect(win.location.reload).toHaveBeenCalledTimes(1)

    // duplicate controllerchange in same page lifetime should not reload again
    controllerChangeCb?.()
    expect(win.location.reload).toHaveBeenCalledTimes(1)
  })

  it('clears reload guard when reload flag is already set so future updates can reload', async () => {
    const { listeners, swContainer, win } = setupEnv({ prod: true, controller: {}, waiting: null, online: true })
    ;(win.sessionStorage.getItem as any).mockReturnValue('1')
    const { registerServiceWorker } = await import('./registerSW')
    registerServiceWorker({})
    for (const cb of listeners.load ?? []) await cb()
    await flush()

    const controllerChangeCb = swContainer.addEventListener.mock.calls.find((c: any[]) => c[0] === 'controllerchange')?.[1]
    controllerChangeCb?.()
    expect(win.sessionStorage.removeItem).toHaveBeenCalledWith('gradex-sw-reloaded')
    expect(win.location.reload).not.toHaveBeenCalled()

    // next controllerchange should trigger reload normally
    ;(win.sessionStorage.getItem as any).mockReturnValue(null)
    controllerChangeCb?.()
    expect(win.location.reload).toHaveBeenCalledTimes(1)
  })
})

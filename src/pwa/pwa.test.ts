import { describe, expect, it } from 'vitest'
// @ts-ignore - Vite raw/json imports resolve in Vitest
import manifest from '../../public/manifest.webmanifest?raw'
// @ts-ignore
import sw from '../../public/sw.js?raw'
// @ts-ignore
import html from '../../index.html?raw'

describe('PWA manifest', () => {
  it('has required Gradex identity and icons', () => {
    const m = JSON.parse(manifest as string)
    expect(m.name).toBe('Gradex')
    expect(m.short_name).toBe('Gradex')
    expect(m.description).toContain('Grades. Progress. Simplified.')
    expect(m.start_url).toBe('/')
    expect(m.scope).toBe('/')
    expect(m.display).toBe('standalone')
    expect(m.background_color).toBe('#090810')
    expect(m.theme_color).toBe('#090810')
    const sizes = m.icons.map((i: any) => `${i.sizes}:${i.purpose}`)
    expect(sizes).toContain('192x192:any')
    expect(sizes).toContain('512x512:any')
    expect(sizes).toContain('512x512:maskable')
    for (const icon of m.icons) {
      expect(icon.src).toMatch(/^\/icons\/.+\.png$/)
    }
  })
})

describe('Service worker source', () => {
  it('uses app-shell caching, navigation fallback, and safe updates', () => {
    const s = sw as string
    // Build replaces __BUILD_ID__ in dist/sw.js; source keeps a deterministic placeholder.
    expect(s).toMatch(/const VERSION = 'gradex-shell-[A-Za-z0-9._-]+'/)
    expect(s).toContain("const APP_SHELL_CACHE = VERSION")
    expect(s).toContain('cache.addAll(APP_SHELL_URLS)')
    expect(s).toContain("request.mode === 'navigate'")
    expect(s).toContain("cache.match('/index.html'")
    expect(s).toContain('SKIP_WAITING')
    expect(s).toContain('self.skipWaiting()')
    expect(s).toContain("key.startsWith('gradex-shell-')")
    expect(s).toContain('caches.delete(key)')
    // Must not touch IndexedDB / academic data.
    expect(s).not.toContain('indexedDB')
    expect(s).not.toContain('gradex-db')
    expect(s).not.toContain("stores")
  })
})

describe('PWA HTML wiring', () => {
  it('links manifest and icons', () => {
    const h = html as string
    expect(h).toContain('rel="manifest"')
    expect(h).toContain('/manifest.webmanifest')
    expect(h).toContain('name="theme-color"')
    expect(h).toContain('content="#090810"')
    expect(h).toContain('rel="apple-touch-icon"')
    expect(h).toContain('Gradex')
  })
})

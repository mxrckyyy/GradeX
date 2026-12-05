import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SW_BUILD_ID_PLACEHOLDER, injectSwVersion } from './swBuildVersion.js'

function makeTempDist() {
  const root = mkdtempSync(join(tmpdir(), 'gradex-sw-build-'))
  const dist = join(root, 'dist')
  mkdirSync(dist, { recursive: true })
  return { root, dist }
}

function writeFixture(dist, opts) {
  if (!opts?.skipIndex) writeFileSync(join(dist, 'index.html'), opts?.index ?? '<html><script src="/assets/app-abc.js"></script></html>', 'utf8')
  if (!opts?.skipSw) writeFileSync(join(dist, 'sw.js'), opts?.sw ?? `const VERSION = 'gradex-shell-${SW_BUILD_ID_PLACEHOLDER}';\nconst APP_SHELL_CACHE = VERSION;\n`, 'utf8')
}

describe('injectSwVersion', () => {
  it('injects a deterministic 12-hex gradex-shell version into emitted sw.js', () => {
    const { root, dist } = makeTempDist()
    try {
      writeFixture(dist)
      const result = injectSwVersion(dist)
      expect(result.version).toMatch(/^gradex-shell-[a-f0-9]{12}$/)
      const out = readFileSync(join(dist, 'sw.js'), 'utf8')
      expect(out).toContain(`const VERSION = '${result.version}'`)
      expect(out).not.toContain(SW_BUILD_ID_PLACEHOLDER)
      expect(out).toContain("const APP_SHELL_CACHE = VERSION;")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('is deterministic for the same emitted index.html', () => {
    const a = makeTempDist()
    const b = makeTempDist()
    try {
      writeFixture(a.dist, { index: '<html>same</html>' })
      writeFixture(b.dist, { index: '<html>same</html>' })
      expect(injectSwVersion(a.dist).version).toBe(injectSwVersion(b.dist).version)
    } finally {
      rmSync(a.root, { recursive: true, force: true })
      rmSync(b.root, { recursive: true, force: true })
    }
  })

  it('changes version when emitted index.html changes', () => {
    const a = makeTempDist()
    const b = makeTempDist()
    try {
      writeFixture(a.dist, { index: '<html>build-a</html>' })
      writeFixture(b.dist, { index: '<html>build-b</html>' })
      expect(injectSwVersion(a.dist).version).not.toBe(injectSwVersion(b.dist).version)
    } finally {
      rmSync(a.root, { recursive: true, force: true })
      rmSync(b.root, { recursive: true, force: true })
    }
  })

  it('fails when emitted index.html is missing', () => {
    const { root, dist } = makeTempDist()
    try {
      writeFixture(dist, { skipIndex: true })
      expect(() => injectSwVersion(dist)).toThrow(/Missing emitted index\.html/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('fails when emitted sw.js is missing', () => {
    const { root, dist } = makeTempDist()
    try {
      writeFixture(dist, { skipSw: true })
      expect(() => injectSwVersion(dist)).toThrow(/Missing emitted service worker/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('fails when placeholder is missing', () => {
    const { root, dist } = makeTempDist()
    try {
      writeFixture(dist, { sw: "const VERSION = 'gradex-shell-already-injected';" })
      expect(() => injectSwVersion(dist)).toThrow(/Placeholder __BUILD_ID__ was not found/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('fails when placeholder appears more than once', () => {
    const { root, dist } = makeTempDist()
    try {
      writeFixture(dist, { sw: `const VERSION='gradex-shell-${SW_BUILD_ID_PLACEHOLDER}';const X='${SW_BUILD_ID_PLACEHOLDER}';` })
      expect(() => injectSwVersion(dist)).toThrow(/appears 2 times/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('does not modify the source public/sw.js template', () => {
    const { root, dist } = makeTempDist()
    const sourceDir = join(root, 'public')
    mkdirSync(sourceDir, { recursive: true })
    const sourceSw = join(sourceDir, 'sw.js')
    const sourceContent = `const VERSION = 'gradex-shell-${SW_BUILD_ID_PLACEHOLDER}';\n`
    writeFileSync(sourceSw, sourceContent, 'utf8')
    try {
      writeFixture(dist)
      injectSwVersion(dist)
      expect(readFileSync(sourceSw, 'utf8')).toBe(sourceContent)
      expect(readFileSync(join(dist, 'sw.js'), 'utf8')).not.toContain(SW_BUILD_ID_PLACEHOLDER)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

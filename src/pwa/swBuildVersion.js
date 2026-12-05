import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

export const SW_BUILD_ID_PLACEHOLDER = '__BUILD_ID__'
export const SW_CACHE_PREFIX = 'gradex-shell-'

export function injectSwVersion(distDir) {
  const swPath = resolve(distDir, 'sw.js')
  const indexPath = resolve(distDir, 'index.html')
  if (!existsSync(indexPath)) {
    throw new Error(`[gradex-sw-version] Missing emitted index.html at ${indexPath}`)
  }
  if (!existsSync(swPath)) {
    throw new Error(`[gradex-sw-version] Missing emitted service worker at ${swPath}`)
  }
  const indexHtml = readFileSync(indexPath)
  const hash = createHash('sha256').update(indexHtml).digest('hex').slice(0, 12)
  if (!/^[a-f0-9]{12}$/.test(hash)) {
    throw new Error(`[gradex-sw-version] Generated build id is invalid: "${hash}"`)
  }
  const sw = readFileSync(swPath, 'utf8')
  const matches = sw.match(new RegExp(SW_BUILD_ID_PLACEHOLDER, 'g')) ?? []
  if (matches.length === 0) {
    throw new Error(`[gradex-sw-version] Placeholder ${SW_BUILD_ID_PLACEHOLDER} was not found in ${swPath}`)
  }
  if (matches.length > 1) {
    throw new Error(`[gradex-sw-version] Placeholder ${SW_BUILD_ID_PLACEHOLDER} appears ${matches.length} times in ${swPath}; expected exactly once`)
  }
  const version = `${SW_CACHE_PREFIX}${hash}`
  const next = sw.replace(SW_BUILD_ID_PLACEHOLDER, hash)
  if (next.includes(SW_BUILD_ID_PLACEHOLDER)) {
    throw new Error(`[gradex-sw-version] Placeholder ${SW_BUILD_ID_PLACEHOLDER} still present after injection in ${swPath}`)
  }
  if (!next.includes(`const VERSION = '${version}'`)) {
    throw new Error(`[gradex-sw-version] Expected version string "${version}" was not injected into ${swPath}`)
  }
  writeFileSync(swPath, next, 'utf8')
  return { version, swPath, indexPath }
}

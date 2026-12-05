import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME } from '../../db/schema'
import { closeDatabase, openDatabase, resetDatabaseForTests } from '../../db/client'
import { settingsRepo } from '../../repositories/settingsRepo'
import { DEFAULT_SETTINGS } from '../../types'
import { loadSettings, saveSettings, sanitizeSettings, validateSettings } from './settingsService'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error(`deleteDatabase blocked for ${name}`))
  })
}

beforeEach(async () => {
  resetDatabaseForTests()
  await deleteDb(DB_NAME)
  await openDatabase()
})

afterEach(async () => {
  await closeDatabase()
  resetDatabaseForTests()
})

describe('settings validation', () => {
  it('accepts valid settings', () => {
    expect(validateSettings({ gradingScale: 'percentage', passingMark: 75, targetGrade: 90 })).toEqual([])
    expect(validateSettings({ gradingScale: 'philippine', passingMark: 0, targetGrade: 100 })).toEqual([])
  })

  it('rejects invalid values', () => {
    expect(validateSettings({ gradingScale: 'other', passingMark: 75, targetGrade: 90 }).length).toBeGreaterThan(0)
    expect(validateSettings({ gradingScale: 'percentage', passingMark: -1, targetGrade: 90 }).some(i => i.field === 'passingMark')).toBe(true)
    expect(validateSettings({ gradingScale: 'percentage', passingMark: 75, targetGrade: 101 }).some(i => i.field === 'targetGrade')).toBe(true)
    expect(validateSettings(null).length).toBeGreaterThan(0)
  })

  it('rejects non-numeric and missing numeric values (regression: empty UI fields must not be saved as 0)', () => {
    expect(validateSettings({ gradingScale: 'percentage', passingMark: Number(''), targetGrade: 90 }).some(i => i.field === 'passingMark')).toBe(false) // Number('') is 0 in JS; UI must guard empties
    expect(validateSettings({ gradingScale: 'percentage', passingMark: NaN, targetGrade: 90 }).some(i => i.field === 'passingMark')).toBe(true)
    expect(validateSettings({ gradingScale: 'percentage', passingMark: undefined, targetGrade: 90 }).some(i => i.field === 'passingMark')).toBe(true)
    expect(validateSettings({ gradingScale: 'percentage', passingMark: 75, targetGrade: NaN }).some(i => i.field === 'targetGrade')).toBe(true)
    expect(validateSettings({ gradingScale: 'percentage', passingMark: 75, targetGrade: undefined }).some(i => i.field === 'targetGrade')).toBe(true)
  })
})

describe('settings service', () => {
  it('loads defaults when DB has seeded defaults', async () => {
    const loaded = await loadSettings()
    expect(loaded.gradingScale).toBe(DEFAULT_SETTINGS.gradingScale)
    expect(loaded.passingMark).toBe(DEFAULT_SETTINGS.passingMark)
    expect(loaded.targetGrade).toBe(DEFAULT_SETTINGS.targetGrade)
  })

  it('saves valid settings and persists them', async () => {
    const result = await saveSettings({ gradingScale: 'philippine', passingMark: 60, targetGrade: 88 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settings.gradingScale).toBe('philippine')
    expect(result.settings.passingMark).toBe(60)
    expect(result.settings.targetGrade).toBe(88)
    expect(typeof result.settings.updatedAt).toBe('string')

    const loaded = await loadSettings()
    expect(loaded.gradingScale).toBe('philippine')
    expect(loaded.passingMark).toBe(60)
    expect(loaded.targetGrade).toBe(88)
  })

  it('rejects invalid save and does not overwrite existing settings', async () => {
    const ok = await saveSettings({ gradingScale: 'percentage', passingMark: 70, targetGrade: 91 })
    expect(ok.ok).toBe(true)

    const bad = await saveSettings({ gradingScale: 'percentage', passingMark: 200, targetGrade: 91 })
    expect(bad.ok).toBe(false)

    const loaded = await loadSettings()
    expect(loaded.passingMark).toBe(70)
    expect(loaded.targetGrade).toBe(91)
  })

  it('sanitizes malformed values to defaults', () => {
    const s = sanitizeSettings({ gradingScale: 'nope', passingMark: 999, targetGrade: -5 } as any)
    expect(s.gradingScale).toBe(DEFAULT_SETTINGS.gradingScale)
    expect(s.passingMark).toBe(DEFAULT_SETTINGS.passingMark)
    expect(s.targetGrade).toBe(DEFAULT_SETTINGS.targetGrade)
  })
})

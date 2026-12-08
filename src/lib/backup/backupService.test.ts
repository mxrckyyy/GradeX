import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME, DB_VERSION, META_APP_KEY, META_SCHEMA_VERSION_KEY, SETTINGS_KEY, STORES } from '../../db/schema'
import { closeDatabase, openDatabase, reqToPromise, resetDatabaseForTests, withStore } from '../../db/client'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { templatesRepo } from '../../repositories/templatesRepo'
import { settingsRepo } from '../../repositories/settingsRepo'
import { metaRepo } from '../../repositories/metaRepo'
import { buildBackupPayload, parseBackupJson, validateBackupPayload, restoreBackupPayload } from './backupService'
import type { BackupPayload } from './backupTypes'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error(`deleteDatabase blocked for ${name}`))
  })
}

const subjectA = {
  id: 'sub-a',
  name: 'Math',
  units: 3,
  excludeFromGWA: false,
  components: [
    { id: 'c1', name: 'Quiz', weight: 30, dropLowest: 1, scores: [
      { id: 's1', label: 'Q1', score: 18.123456789, maxScore: 20, date: '2026-01-01' },
      { id: 's2', label: 'Q2', score: 0, maxScore: 20 },
      { id: 's3', label: 'Q3', score: null, maxScore: 20 },
    ] },
    { id: 'c2', name: 'Exam', weight: 70, scores: [] },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

const templateA = { id: 'tpl-a', name: 'Default', components: [{ name: 'Quiz', weight: 30, dropLowest: 1 }, { name: 'Exam', weight: 70 }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }

beforeEach(async () => {
  resetDatabaseForTests()
  await deleteDb(DB_NAME)
  await openDatabase()
})

afterEach(async () => {
  await closeDatabase()
  resetDatabaseForTests()
})

describe('backup export', () => {
  it('builds a valid backup with all supported data and preserves values', async () => {
    await subjectsRepo.put(subjectA as any)
    await templatesRepo.put(templateA as any)
    await settingsRepo.put({ gradingScale: 'philippine', passingMark: 60, targetGrade: 90, updatedAt: '2026-01-03T00:00:00.000Z' })

    const payload = await buildBackupPayload()
    expect(payload.app).toBe('Gradex')
    expect(payload.backupVersion).toBe(2)
    expect(payload.schemaVersion).toBe(DB_VERSION)
    expect(new Date(payload.exportedAt).toString()).not.toBe('Invalid Date')
    expect(payload.data.subjects).toHaveLength(1)
    expect(payload.data.templates).toHaveLength(1)
    expect(payload.data.settings.gradingScale).toBe('philippine')
    expect(payload.data.subjects[0].id).toBe('sub-a')
    expect(payload.data.templates[0].id).toBe('tpl-a')
    expect(payload.data.subjects[0].components[0].scores[0].score).toBe(18.123456789)
    expect(payload.data.subjects[0].components[0].scores[1].score).toBe(0)
    expect(payload.data.subjects[0].components[0].scores[2].score).toBeNull()

    // export does not mutate DB
    expect((await subjectsRepo.list())).toHaveLength(1)
  })
})

describe('backup validation', () => {
  it('accepts a valid backup', async () => {
    const payload = await buildBackupPayload()
    const result = validateBackupPayload(payload)
    expect(result.ok).toBe(true)
  })

  it('rejects invalid JSON and malformed payloads', () => {
    expect(parseBackupJson('').ok).toBe(false)
    expect(parseBackupJson('{bad').ok).toBe(false)
    expect(validateBackupPayload(null).ok).toBe(false)
    expect(validateBackupPayload({}).ok).toBe(false)
    expect(validateBackupPayload({ app: 'Other', backupVersion: 1, schemaVersion: 1, exportedAt: new Date().toISOString(), data: { subjects: [], templates: [], settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 } } }).ok).toBe(false)
    expect(validateBackupPayload({ app: 'Gradex', backupVersion: 99, schemaVersion: 1, exportedAt: new Date().toISOString(), data: { subjects: [], templates: [], settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 } } }).ok).toBe(false)
  })

  it('rejects invalid records and duplicate IDs', () => {
    const base: BackupPayload = { app: 'Gradex', backupVersion: 1, schemaVersion: 1, exportedAt: new Date().toISOString(), data: { subjects: [], templates: [], settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 } } }
    const badWeight = structuredClone(base)
    badWeight.data.subjects = [{ ...subjectA, components: [{ ...subjectA.components[0], weight: 20 }, subjectA.components[1]] }] as any
    expect(validateBackupPayload(badWeight).ok).toBe(false)

    const badScore = structuredClone(base)
    badScore.data.subjects = [{ ...subjectA, components: [{ ...subjectA.components[0], scores: [{ id: 'x', label: 'X', score: 999, maxScore: 10 }] }, subjectA.components[1]] }] as any
    expect(validateBackupPayload(badScore).ok).toBe(false)

    const dup = structuredClone(base)
    dup.data.subjects = [subjectA as any, { ...subjectA, name: 'Copy' } as any]
    expect(validateBackupPayload(dup).ok).toBe(false)
  })
})

describe('restore', () => {
  it('previews and restores valid backup as full replacement', async () => {
    await subjectsRepo.put(subjectA as any)
    await templatesRepo.put(templateA as any)

    const backup = await buildBackupPayload()
    const checked = validateBackupPayload(backup)
    expect(checked.ok).toBe(true)
    if (!checked.ok) return
    expect(checked.preview.subjectCount).toBe(1)
    expect(checked.preview.templateCount).toBe(1)
    expect(checked.preview.totalUnits).toBe(3)

    // change current DB after backup
    await subjectsRepo.put({ ...subjectA, id: 'sub-b', name: 'Physics' } as any)
    expect((await subjectsRepo.list())).toHaveLength(2)

    // restore original backup (full replacement) => sub-b removed
    await restoreBackupPayload(checked.backup)
    const subjects = await subjectsRepo.list()
    expect(subjects).toHaveLength(1)
    expect(subjects[0].id).toBe('sub-a')
    expect(subjects[0].components[0].scores[2].score).toBeNull()
    expect(subjects[0].components[0].scores[1].score).toBe(0)
  })

  it('does not modify DB when backup is invalid', async () => {
    await subjectsRepo.put(subjectA as any)
    const bad = { app: 'Gradex', backupVersion: 1, schemaVersion: 1, exportedAt: new Date().toISOString(), data: { subjects: [{ bad: true }], templates: [], settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 } } }
    const checked = validateBackupPayload(bad)
    expect(checked.ok).toBe(false)
    const subjects = await subjectsRepo.list()
    expect(subjects).toHaveLength(1)
    expect(subjects[0].id).toBe('sub-a')
  })

  it('rejects invalid direct restore before destructive writes and leaves all stores untouched', async () => {
    await subjectsRepo.put(subjectA as any)
    await templatesRepo.put(templateA as any)
    await settingsRepo.put({ gradingScale: 'philippine', passingMark: 60, targetGrade: 91, updatedAt: '2026-01-03T00:00:00.000Z' })
    await metaRepo.put('migration_v1_to_v2', { status: 'completed', from: 1, to: 2 })
    await metaRepo.put('local-only-marker', { keep: true })

    const subjectsBefore = await subjectsRepo.list()
    const templatesBefore = await templatesRepo.list()
    const settingsBefore = await settingsRepo.get()
    const metaBefore = await withStore(STORES.meta, 'readonly', async (store) => await reqToPromise(store.getAll() as IDBRequest<Array<{ key: string; value: unknown }>>))

    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction')
    const bad = { app: 'Gradex', backupVersion: 1, schemaVersion: 1, exportedAt: new Date().toISOString(), data: { subjects: [{ bad: true }], templates: [], settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 } } }
    await expect(restoreBackupPayload(bad)).rejects.toThrow(/Backup restore failed validation/)
    expect(txSpy).not.toHaveBeenCalled()
    txSpy.mockRestore()

    expect(await subjectsRepo.list()).toEqual(subjectsBefore)
    expect(await templatesRepo.list()).toEqual(templatesBefore)
    expect(await settingsRepo.get()).toEqual(settingsBefore)
    const metaAfter = await withStore(STORES.meta, 'readonly', async (store) => await reqToPromise(store.getAll() as IDBRequest<Array<{ key: string; value: unknown }>>))
    expect(metaAfter).toEqual(metaBefore)
  })

  it('rejects structurally invalid direct restore payload without mutating existing data', async () => {
    await subjectsRepo.put(subjectA as any)
    await templatesRepo.put(templateA as any)
    await settingsRepo.put({ gradingScale: 'percentage', passingMark: 75, targetGrade: 85, updatedAt: '2026-01-03T00:00:00.000Z' })

    const subjectsBefore = await subjectsRepo.list()
    const templatesBefore = await templatesRepo.list()
    const settingsBefore = await settingsRepo.get()
    const metaBefore = await withStore(STORES.meta, 'readonly', async (store) => await reqToPromise(store.getAll() as IDBRequest<Array<{ key: string; value: unknown }>>))

    await expect(restoreBackupPayload({ nope: true })).rejects.toThrow(/Backup restore failed validation/)

    expect(await subjectsRepo.list()).toEqual(subjectsBefore)
    expect(await templatesRepo.list()).toEqual(templatesBefore)
    expect(await settingsRepo.get()).toEqual(settingsBefore)
    expect(await withStore(STORES.meta, 'readonly', async (store) => await reqToPromise(store.getAll() as IDBRequest<Array<{ key: string; value: unknown }>>))).toEqual(metaBefore)
  })

  it('valid direct restore rebuilds canonical meta and preserves full replacement semantics', async () => {
    await subjectsRepo.put({ ...subjectA, id: 'old-sub', name: 'Old' } as any)
    await templatesRepo.put({ ...templateA, id: 'old-tpl', name: 'Old Template' } as any)
    await settingsRepo.put({ gradingScale: 'philippine', passingMark: 60, targetGrade: 91, updatedAt: '2026-01-05T00:00:00.000Z' })
    await metaRepo.put('migration_v1_to_v2', { status: 'completed', from: 1, to: 2 })
    await metaRepo.put('local-only-marker', { keep: true })

    const backup: BackupPayload = {
      app: 'Gradex', backupVersion: 2, schemaVersion: 2, exportedAt: '2026-01-09T00:00:00.000Z',
      data: {
        subjects: [{ ...subjectA, id: 'new-sub', name: 'Restored Math' } as any],
        templates: [{ ...templateA, id: 'new-tpl', name: 'Restored Template' } as any],
        settings: { gradingScale: 'percentage', passingMark: 70, targetGrade: 88, updatedAt: '2026-01-08T00:00:00.000Z' },
      },
    }

    await restoreBackupPayload(backup)

    const subjects = await subjectsRepo.list()
    const templates = await templatesRepo.list()
    expect(subjects).toHaveLength(1)
    expect(subjects[0].id).toBe('new-sub')
    expect(templates).toHaveLength(1)
    expect(templates[0].id).toBe('new-tpl')
    expect(await settingsRepo.get()).toEqual({ gradingScale: 'percentage', passingMark: 70, targetGrade: 88, updatedAt: '2026-01-08T00:00:00.000Z' })

    // Restore rebuilds canonical metadata for the restored DB; it does not import unrelated local migration-history markers.
    const metaRecords = await withStore(STORES.meta, 'readonly', async (store) => await reqToPromise(store.getAll() as IDBRequest<Array<{ key: string; value: unknown }>>))
    expect(metaRecords).toEqual(expect.arrayContaining([
      { key: META_SCHEMA_VERSION_KEY, value: DB_VERSION },
      { key: META_APP_KEY, value: 'Gradex' },
    ]))
    expect(metaRecords.find((r) => r.key === 'migration_v1_to_v2')).toBeUndefined()
    expect(metaRecords.find((r) => r.key === 'local-only-marker')).toBeUndefined()
    expect(metaRecords).toHaveLength(2)
  })

  it('preserves original data if restore transaction fails (rollback)', async () => {
    await subjectsRepo.put(subjectA as any)
    await templatesRepo.put(templateA as any)

    const backup: BackupPayload = {
      app: 'Gradex', backupVersion: 1, schemaVersion: 1, exportedAt: new Date().toISOString(),
      data: {
        subjects: [{ ...subjectA, id: 'new-sub' } as any],
        templates: [],
        settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 85 },
      },
    }

    // Force a failure during the restore transaction by making put throw once.
    const originalPut = IDBObjectStore.prototype.put
    let calls = 0
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: any[]) {
      calls++
      // fail on first subject put (after clears succeeded)
      if (this.name === 'subjects' && calls > 0) {
        throw new Error('Injected failure')
      }
      return originalPut.apply(this, args as any)
    })

    await expect(restoreBackupPayload(backup)).rejects.toBeTruthy()
    spy.mockRestore()

    const subjects = await subjectsRepo.list()
    const templates = await templatesRepo.list()
    expect(subjects).toHaveLength(1)
    expect(subjects[0].id).toBe('sub-a')
    expect(templates).toHaveLength(1)
  })
})

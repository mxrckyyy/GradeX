import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME, DB_VERSION, STORES, SETTINGS_KEY, META_SCHEMA_VERSION_KEY } from './schema'
import { closeDatabase, openDatabase, resetDatabaseForTests, DbError, withStore, reqToPromise } from './client'
import { subjectsRepo } from '../repositories/subjectsRepo'
import { templatesRepo } from '../repositories/templatesRepo'
import { settingsRepo } from '../repositories/settingsRepo'
import { metaRepo } from '../repositories/metaRepo'
import type { Subject, Template } from '../types'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => {
      // Should not happen in tests because we close in afterEach, but fail loudly if it does.
      reject(new Error(`deleteDatabase blocked for ${name}`))
    }
  })
}

const sampleSubject: Subject = {
  id: 'sub-1',
  name: 'Math',
  units: 3,
  excludeFromGWA: false,
  components: [
    { id: 'c1', name: 'Quizzes', weight: 30, scores: [
      { id: 's1', label: 'Quiz 1', score: null, maxScore: 20 }, // missing
      { id: 's2', label: 'Quiz 2', score: 0, maxScore: 20 },    // zero
    ]},
    { id: 'c2', name: 'Final', weight: 70, scores: [] },
  ],
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
}

const sampleTemplate: Template = {
  id: 'tpl-1',
  name: 'Lecture',
  components: [{ name: 'Quizzes', weight: 30 }, { name: 'Final', weight: 70 }],
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
}

beforeEach(async () => {
  resetDatabaseForTests()
  await deleteDb(DB_NAME)
})

afterEach(async () => {
  await closeDatabase()
  resetDatabaseForTests()
})

describe('DB initialization', () => {
  it('creates database v1 with required stores and indexes', async () => {
    const db = await openDatabase()
    expect(db.name).toBe(DB_NAME)
    expect(db.version).toBe(DB_VERSION)
    expect(Array.from(db.objectStoreNames)).toEqual(expect.arrayContaining([STORES.subjects, STORES.templates, STORES.settings, STORES.meta]))

    const tx = db.transaction([STORES.subjects, STORES.templates], 'readonly')
    const subjectStore = tx.objectStore(STORES.subjects)
    const templateStore = tx.objectStore(STORES.templates)
    expect(Array.from(subjectStore.indexNames)).toEqual(expect.arrayContaining(['by_name', 'by_updatedAt']))
    expect(Array.from(templateStore.indexNames)).toEqual(expect.arrayContaining(['by_name']))
  })

  it('seeds default settings and meta on first creation', async () => {
    await openDatabase()
    const settings = await settingsRepo.get()
    expect(settings.gradingScale).toBe('percentage')
    expect(settings.passingMark).toBe(75)
    expect(settings.targetGrade).toBe(85)
    const schemaVersion = await metaRepo.get(META_SCHEMA_VERSION_KEY)
    expect(schemaVersion).toBe(DB_VERSION)
  })

  it('reopens existing database without losing data', async () => {
    await subjectsRepo.put(sampleSubject)
    await closeDatabase()
    resetDatabaseForTests()
    const db = await openDatabase()
    expect(db.version).toBe(DB_VERSION)
    const got = await subjectsRepo.get('sub-1')
    expect(got?.name).toBe('Math')
  })

  it('reports initialization failure when IndexedDB unavailable', async () => {
    const original = globalThis.indexedDB
    // @ts-expect-error test
    delete globalThis.indexedDB
    resetDatabaseForTests()
    await expect(openDatabase()).rejects.toBeInstanceOf(DbError)
    globalThis.indexedDB = original
  })
})

describe('subjects repo', () => {
  it('creates, reads, updates, deletes, and lists subjects', async () => {
    await subjectsRepo.put(sampleSubject)
    expect((await subjectsRepo.get('sub-1'))?.name).toBe('Math')
    await subjectsRepo.put({ ...sampleSubject, name: 'Math Updated', updatedAt: '2026-12-05T01:00:00.000Z' })
    expect((await subjectsRepo.get('sub-1'))?.name).toBe('Math Updated')
    const list = await subjectsRepo.list()
    expect(list).toHaveLength(1)
    await subjectsRepo.delete('sub-1')
    expect(await subjectsRepo.get('sub-1')).toBeUndefined()
    expect(await subjectsRepo.list()).toEqual([])
  })

  it('returns undefined for missing record', async () => {
    expect(await subjectsRepo.get('missing')).toBeUndefined()
  })

  it('preserves null vs zero scores and relationships', async () => {
    await subjectsRepo.put(sampleSubject)
    const got = await subjectsRepo.get('sub-1')
    const scores = got?.components[0].scores ?? []
    expect(scores[0].score).toBeNull()
    expect(scores[1].score).toBe(0)
    expect(got?.components).toHaveLength(2)
    expect(got?.components[1].scores).toEqual([])
  })

  it('bulkPut and clear work', async () => {
    await subjectsRepo.bulkPut([sampleSubject, { ...sampleSubject, id: 'sub-2', name: 'English' }])
    expect((await subjectsRepo.list())).toHaveLength(2)
    await subjectsRepo.clear()
    expect((await subjectsRepo.list())).toHaveLength(0)
  })
})

describe('templates repo', () => {
  it('CRUD works for templates', async () => {
    await templatesRepo.put(sampleTemplate)
    expect((await templatesRepo.get('tpl-1'))?.name).toBe('Lecture')
    await templatesRepo.put({ ...sampleTemplate, name: 'Lecture v2' })
    expect((await templatesRepo.get('tpl-1'))?.name).toBe('Lecture v2')
    expect((await templatesRepo.list())).toHaveLength(1)
    await templatesRepo.delete('tpl-1')
    expect(await templatesRepo.get('tpl-1')).toBeUndefined()
  })
})

describe('settings/meta repos', () => {
  it('persists settings updates', async () => {
    await settingsRepo.put({ gradingScale: 'philippine', passingMark: 75, targetGrade: 90, updatedAt: '2026-12-05T00:00:00.000Z' })
    const got = await settingsRepo.get()
    expect(got.gradingScale).toBe('philippine')
    expect(got.targetGrade).toBe(90)
  })

  it('persists meta values', async () => {
    await metaRepo.put('x', { ok: true })
    expect(await metaRepo.get('x')).toEqual({ ok: true })
  })
})

describe('transaction failure behavior', () => {
  it('does not report success when request fails', async () => {
    await openDatabase()
    // Attempt to write to a missing store should fail.
    await expect(withStore('missing_store', 'readwrite', async (store) => {
      await reqToPromise(store.put({ id: 'x' }))
    })).rejects.toBeTruthy()
  })
})

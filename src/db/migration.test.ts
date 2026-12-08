import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME, DB_VERSION, META_SCHEMA_VERSION_KEY, SETTINGS_KEY, STORES } from './schema'
import { closeDatabase, openDatabase, resetDatabaseForTests, withStore, reqToPromise } from './client'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error(`deleteDatabase blocked for ${name}`))
  })
}

function openV1Db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      const subjects = db.createObjectStore(STORES.subjects, { keyPath: 'id' })
      subjects.createIndex('by_name', 'name', { unique: false })
      subjects.createIndex('by_updatedAt', 'updatedAt', { unique: false })
      const templates = db.createObjectStore(STORES.templates, { keyPath: 'id' })
      templates.createIndex('by_name', 'name', { unique: false })
      db.createObjectStore(STORES.settings, { keyPath: 'key' })
      db.createObjectStore(STORES.meta, { keyPath: 'key' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

const v1Subject = {
  id: 'sub-1',
  name: 'Math',
  units: 3,
  excludeFromGWA: false,
  components: [
    { id: 'c1', name: 'Quizzes', weight: 30, dropLowest: 1, scores: [
      { id: 's1', label: 'Q1', score: null, maxScore: 20 },
      { id: 's2', label: 'Q2', score: 0, maxScore: 20 },
      { id: 's3', label: 'Q3', score: 18, maxScore: 20 },
    ] },
    { id: 'c2', name: 'Final Exam', weight: 70, scores: [] },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}
const v1Template = { id: 'tpl-1', name: 'Lecture', components: [{ name: 'Quiz', weight: 40 }, { name: 'Exam', weight: 60, dropLowest: 1 }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' }
const v1Settings = { key: SETTINGS_KEY, gradingScale: 'percentage', passingMark: 75, targetGrade: 90, updatedAt: '2026-01-03T00:00:00.000Z' }

async function seedV1() {
  const db = await openV1Db()
  const tx = db.transaction([STORES.subjects, STORES.templates, STORES.settings, STORES.meta], 'readwrite')
  tx.objectStore(STORES.subjects).put(v1Subject)
  tx.objectStore(STORES.templates).put(v1Template)
  tx.objectStore(STORES.settings).put(v1Settings)
  tx.objectStore(STORES.meta).put({ key: META_SCHEMA_VERSION_KEY, value: 1 })
  tx.objectStore(STORES.meta).put({ key: 'app', value: 'Gradex' })
  await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error) })
  db.close()
}

beforeEach(async () => { resetDatabaseForTests(); await deleteDb(DB_NAME) })
afterEach(async () => { await closeDatabase(); resetDatabaseForTests() })

describe('IndexedDB v1 -> v2 migration', () => {
  it('upgrades v1 fixture to v2 and normalizes legacy records without period auto-mapping', async () => {
    await seedV1()
    const db = await openDatabase()
    expect(db.version).toBe(DB_VERSION)
    const subject = await withStore(STORES.subjects, 'readonly', (s) => reqToPromise(s.get('sub-1') as IDBRequest<any>))
    expect(subject.gradingModel).toBe('legacy-v1')
    expect(subject.gradingPeriods).toBeUndefined()
    expect(subject.components).toHaveLength(2)
    expect(subject.components[0].dropLowest).toBe(1)
    expect(subject.components[0].scores[0].score).toBeNull()
    expect(subject.components[0].scores[1].score).toBe(0)
    expect(subject.components[0].scores[2].score).toBe(18)
    expect(subject.createdAt).toBe(v1Subject.createdAt)
    expect(subject.updatedAt).toBe(v1Subject.updatedAt)

    const template = await withStore(STORES.templates, 'readonly', (s) => reqToPromise(s.get('tpl-1') as IDBRequest<any>))
    expect(template.gradingModel).toBe('legacy-v1')
    expect(template.components[1].dropLowest).toBe(1)
    expect(template.createdAt).toBe(v1Template.createdAt)

    const settings = await withStore(STORES.settings, 'readonly', (s) => reqToPromise(s.get(SETTINGS_KEY) as IDBRequest<any>))
    expect(settings).toMatchObject({ gradingScale: 'percentage', passingMark: 75, targetGrade: 90 })

    const schemaMeta = await withStore(STORES.meta, 'readonly', (s) => reqToPromise(s.get(META_SCHEMA_VERSION_KEY) as IDBRequest<any>))
    expect(schemaMeta.value).toBe(2)
    const migrationMeta = await withStore(STORES.meta, 'readonly', (s) => reqToPromise(s.get('migration_v1_to_v2') as IDBRequest<any>))
    expect(migrationMeta.value.status).toBe('completed')
  })

  it('reopens upgraded DB without destructive remigration', async () => {
    await seedV1()
    await openDatabase()
    await closeDatabase(); resetDatabaseForTests()
    const db2 = await openDatabase()
    expect(db2.version).toBe(2)
    const subject = await withStore(STORES.subjects, 'readonly', (s) => reqToPromise(s.get('sub-1') as IDBRequest<any>))
    expect(subject.gradingModel).toBe('legacy-v1')
    expect(subject.components[0].scores[0].score).toBeNull()
    expect(subject.components[0].scores[1].score).toBe(0)
    await closeDatabase(); resetDatabaseForTests()
    const db3 = await openDatabase()
    expect(db3.version).toBe(2)
    const subject3 = await withStore(STORES.subjects, 'readonly', (s) => reqToPromise(s.get('sub-1') as IDBRequest<any>))
    expect(subject3.name).toBe('Math')
  })
})

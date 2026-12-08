import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME, DB_VERSION, STORES, SETTINGS_KEY, META_SCHEMA_VERSION_KEY } from './schema'
import { closeDatabase, getDbLifecycleStatus, openDatabase, resetDatabaseForTests, subscribeDbLifecycle, DbError, withStore, withStores, reqToPromise, type DbLifecycleEvent } from './client'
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
  vi.restoreAllMocks()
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
    expect(settings.targetGrade).toBe(90)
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

describe('DB lifecycle reliability', () => {
  it('reuses cached connection for normal opens and concurrent callers', async () => {
    const first = await openDatabase()
    const second = await openDatabase()
    const [a, b] = await Promise.all([openDatabase(), openDatabase()])
    expect(second).toBe(first)
    expect(a).toBe(first)
    expect(b).toBe(first)
  })

  it('clears cached attempt when open fails so next open can retry', async () => {
    const originalOpen = indexedDB.open.bind(indexedDB)
    let calls = 0
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation(((name: string, version?: number) => {
      calls++
      if (calls === 1) {
        const req = {} as IDBOpenDBRequest
        setTimeout(() => {
          (req as any).error = new Error('boom')
          req.onerror?.(new Event('error'))
        }, 0)
        return req
      }
      return originalOpen(name, version)
    }) as typeof indexedDB.open)

    await expect(openDatabase()).rejects.toBeInstanceOf(DbError)
    const db = await openDatabase()
    expect(db.name).toBe(DB_NAME)
    expect(calls).toBe(2)
    spy.mockRestore()
  })

  it('emits blocked then ready when a blocked open later succeeds', async () => {
    const originalOpen = indexedDB.open.bind(indexedDB)
    const events: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => events.push(e))

    let blockedHandler: (() => void) | undefined
    const fakeDb = { name: DB_NAME, version: DB_VERSION, close: vi.fn(), onversionchange: null, onclose: null } as unknown as IDBDatabase
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation((() => {
      const req = {
        result: fakeDb,
        error: null,
        onblocked: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      } as unknown as IDBOpenDBRequest
      setTimeout(() => {
        blockedHandler = req.onblocked as (() => void) | undefined
        req.onblocked?.(new Event('blocked') as any)
        setTimeout(() => {
          req.onsuccess?.(new Event('success'))
        }, 0)
      }, 0)
      return req
    }) as typeof indexedDB.open)

    const db = await openDatabase()
    expect(db).toBe(fakeDb)
    expect(blockedHandler).toBeTypeOf('function')
    expect(events.map((e) => e.state)).toEqual(['blocked', 'ready'])
    expect(getDbLifecycleStatus().state).toBe('ready')
    unsubscribe()
    spy.mockRestore()
    originalOpen // keep reference used
  })

  it('clears blocked status when blocked open errors', async () => {
    const events: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => events.push(e))
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation((() => {
      const req = {
        result: null,
        error: new Error('open failed'),
        onblocked: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      } as unknown as IDBOpenDBRequest
      setTimeout(() => {
        req.onblocked?.(new Event('blocked') as any)
        setTimeout(() => {
          req.onerror?.(new Event('error'))
        }, 0)
      }, 0)
      return req
    }) as typeof indexedDB.open)

    await expect(openDatabase()).rejects.toBeInstanceOf(DbError)
    expect(events.map((e) => e.state)).toEqual(['blocked', 'closed'])
    expect(getDbLifecycleStatus().state).toBe('closed')
    unsubscribe()
    spy.mockRestore()
  })

  it('versionchange closes and invalidates only the current connection', async () => {
    const db1 = await openDatabase()
    const closeSpy1 = vi.spyOn(db1, 'close')
    const events: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => events.push(e))

    db1.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
    expect(closeSpy1).toHaveBeenCalledTimes(1)
    expect(events.some((e) => e.state === 'versionchange')).toBe(true)

    const db2 = await openDatabase()
    expect(db2).not.toBe(db1)

    // Old connection handler must not clear the newer cached connection.
    const closeSpy2 = vi.spyOn(db2, 'close')
    db1.onclose?.(new Event('close'))
    db1.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
    const db3 = await openDatabase()
    expect(db3).toBe(db2)
    expect(closeSpy2).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('a current connection close invalidates cache so next open reopens', async () => {
    const db1 = await openDatabase()
    db1.close()
    // simulate browser close event on current connection
    db1.onclose?.(new Event('close'))

    const db2 = await openDatabase()
    expect(db2).not.toBe(db1)
    expect(db2.name).toBe(DB_NAME)
  })

  it('unsubscribed listeners do not receive notifications and listener errors do not break opens', async () => {
    const seen: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => seen.push(e))
    subscribeDbLifecycle(() => { throw new Error('listener boom') })
    unsubscribe()

    const db = await openDatabase()
    expect(db.name).toBe(DB_NAME)
    expect(seen).toEqual([])
    expect(getDbLifecycleStatus().state).toBe('ready')
  })

  it('retries transaction creation once for a closed-db InvalidStateError and runs callback once', async () => {
    const db1 = await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      if (txAttempts === 1) {
        throw new DOMException('The database connection is closing.', 'InvalidStateError')
      }
      return original.apply(this, args)
    }) as typeof IDBDatabase.prototype.transaction)

    const result = await withStore(STORES.meta, 'readonly', async (store) => {
      callbackRuns++
      return await reqToPromise(store.get(META_SCHEMA_VERSION_KEY) as IDBRequest<any>)
    })

    expect(result?.value).toBe(DB_VERSION)
    expect(callbackRuns).toBe(1)
    expect(txAttempts).toBe(2)
    expect(db1).toBeDefined()
    txSpy.mockRestore()
  })

  it('does not retry non-closed transaction creation errors', async () => {
    await openDatabase()
    let callbackRuns = 0
    await expect(withStore(STORES.subjects, 'readonly', async () => {
      callbackRuns++
      return 'ok'
    })).resolves.toBe('ok') // control: normal path works

    resetDatabaseForTests()
    await deleteDb(DB_NAME)
    await openDatabase()

    // missing store is not a closed-db InvalidStateError; should not retry/callback-retry
    let missingStoreCallbackRuns = 0
    await expect(withStore('missing_store', 'readwrite', async () => {
      missingStoreCallbackRuns++
      return 'nope'
    })).rejects.toBeTruthy()
    expect(missingStoreCallbackRuns).toBe(0)
  })

  it('does not rerun callback when it throws after transaction creation', async () => {
    await openDatabase()
    let callbackRuns = 0
    const err = await withStore(STORES.subjects, 'readwrite', async () => {
      callbackRuns++
      throw new Error('callback failed')
    }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(DbError)
    expect((err as DbError).causeValue).toBeInstanceOf(Error)
    expect(((err as DbError).causeValue as Error).message).toBe('callback failed')
    expect(callbackRuns).toBe(1)
  })

  it('propagates second transaction-creation failure after one reopen retry', async () => {
    await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      if (txAttempts <= 2) {
        throw new DOMException('The database connection is closing.', 'InvalidStateError')
      }
      return original.apply(this, args)
    }) as typeof IDBDatabase.prototype.transaction)

    try {
      await expect(withStore(STORES.meta, 'readonly', async () => {
        callbackRuns++
        return null
      })).rejects.toBeTruthy()

      // first attempt + one retry attempt on reopened connection = 2 transaction creation attempts; callback never ran
      expect(callbackRuns).toBe(0)
      expect(txAttempts).toBe(2)
    } finally {
      txSpy.mockRestore()
    }
  })

  it('does not overwrite newer ready status when a stale connection versionchange/close fires late (M-01)', async () => {
    const db1 = await openDatabase()
    const events: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => events.push(e))
    try {
      // Simulate db1 being replaced by a newer connection while db1 handler is stale.
      db1.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
      expect(getDbLifecycleStatus().state).toBe('versionchange')

      const db2 = await openDatabase()
      expect(db2).not.toBe(db1)
      expect(getDbLifecycleStatus().state).toBe('ready')

      // Stale db1 events must not overwrite db2's ready status.
      db1.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
      expect(getDbLifecycleStatus().state).toBe('ready')
      db1.onclose?.(new Event('close'))
      expect(getDbLifecycleStatus().state).toBe('ready')

      // Current connection events still work.
      db2.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
      expect(getDbLifecycleStatus().state).toBe('versionchange')
      expect(events.filter((e) => e.state === 'ready').length).toBeGreaterThanOrEqual(1)
    } finally {
      unsubscribe()
    }
  })

  it('stale failed open attempt does not overwrite newer successful connection status (M-01)', async () => {
    const originalOpen = indexedDB.open.bind(indexedDB)
    const events: DbLifecycleEvent[] = []
    const unsubscribe = subscribeDbLifecycle((e) => events.push(e))

    let failOldOpen: (() => void) | undefined
    let callCount = 0
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation(((name: string, version?: number) => {
      callCount++
      if (callCount === 1) {
        const req = {
          result: null,
          error: new Error('old open failed'),
          onblocked: null,
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
        } as unknown as IDBOpenDBRequest
        // Do not fire error yet; keep this open attempt pending.
        failOldOpen = () => req.onerror?.(new Event('error'))
        return req
      }
      return originalOpen(name, version)
    }) as typeof indexedDB.open)

    try {
      const pendingOldOpen = openDatabase()
      // Force-reset only the module cache so a newer attempt can start while old request is still pending.
      resetDatabaseForTests()
      // Re-subscribe after resetDatabaseForTests clears listeners.
      unsubscribe()
      const unsubscribe2 = subscribeDbLifecycle((e) => events.push(e))
      try {
        const db2 = await openDatabase()
        expect(db2.name).toBe(DB_NAME)
        expect(getDbLifecycleStatus().state).toBe('ready')

        // Old open attempt fails late; it must not overwrite the newer ready status.
        failOldOpen?.()
        await expect(pendingOldOpen).rejects.toBeInstanceOf(DbError)
        expect(getDbLifecycleStatus().state).toBe('ready')
      } finally {
        unsubscribe2()
      }
    } finally {
      spy.mockRestore()
    }
  })

  it('retries withStores transaction creation once for a closed-db InvalidStateError and runs callback once (L-01)', async () => {
    await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      if (txAttempts === 1) {
        throw new DOMException('The database connection is closing.', 'InvalidStateError')
      }
      return original.apply(this, args)
    }) as typeof IDBDatabase.prototype.transaction)

    try {
      const result = await withStores([STORES.meta, STORES.settings], 'readonly', async (stores) => {
        callbackRuns++
        const meta = await reqToPromise(stores[STORES.meta].get(META_SCHEMA_VERSION_KEY) as IDBRequest<any>)
        return meta?.value
      })

      expect(result).toBe(DB_VERSION)
      expect(callbackRuns).toBe(1)
      expect(txAttempts).toBe(2)
    } finally {
      txSpy.mockRestore()
    }
  })

  it('does not retry withStores for non-closed InvalidStateError and does not rerun callback (L-01/L-02)', async () => {
    await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      throw new DOMException('Transaction inactive.', 'InvalidStateError')
    }) as typeof IDBDatabase.prototype.transaction)

    try {
      await expect(withStores([STORES.meta], 'readonly', async () => {
        callbackRuns++
        return 'nope'
      })).rejects.toBeTruthy()
      expect(callbackRuns).toBe(0)
      expect(txAttempts).toBe(1)
    } finally {
      txSpy.mockRestore()
    }
  })

  it('propagates second withStores transaction-creation failure without invoking callback (L-01)', async () => {
    await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      if (txAttempts <= 2) {
        throw new DOMException('The database connection is closing.', 'InvalidStateError')
      }
      return original.apply(this, args)
    }) as typeof IDBDatabase.prototype.transaction)

    try {
      await expect(withStores([STORES.meta], 'readonly', async () => {
        callbackRuns++
        return null
      })).rejects.toBeTruthy()
      expect(callbackRuns).toBe(0)
      expect(txAttempts).toBe(2)
    } finally {
      txSpy.mockRestore()
    }
  })

  it('does not retry withStores when callback throws after transaction creation (L-01)', async () => {
    await openDatabase()
    let callbackRuns = 0
    const err = await withStores([STORES.subjects], 'readwrite', async () => {
      callbackRuns++
      throw new Error('callback failed')
    }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(DbError)
    expect((err as DbError).causeValue).toBeInstanceOf(Error)
    expect(callbackRuns).toBe(1)
  })

  it('does not retry InvalidStateError when the failed connection is no longer current (M-02/L-02)', async () => {
    const db1 = await openDatabase()
    let callbackRuns = 0
    let txAttempts = 0
    const original = IDBDatabase.prototype.transaction
    const txSpy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation((function (this: IDBDatabase, ...args: [storeNames: string | string[], mode?: IDBTransactionMode]) {
      txAttempts++
      if (txAttempts === 1) {
        // Simulate stale/non-current connection: versionchange clears/replaces cache before the error is handled.
        db1.onversionchange?.(new Event('versionchange') as unknown as IDBVersionChangeEvent)
        throw new DOMException('The database connection is closing.', 'InvalidStateError')
      }
      return original.apply(this, args)
    }) as typeof IDBDatabase.prototype.transaction)

    try {
      await expect(withStore(STORES.meta, 'readonly', async () => {
        callbackRuns++
        return null
      })).rejects.toBeTruthy()

      // Not eligible for retry because connection identity was no longer current.
      expect(callbackRuns).toBe(0)
      expect(txAttempts).toBe(1)
      // Status should still reflect the versionchange of the then-current connection.
      expect(getDbLifecycleStatus().state).toBe('versionchange')
    } finally {
      txSpy.mockRestore()
    }
  })
})

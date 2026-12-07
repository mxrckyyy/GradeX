import { DB_NAME, DB_VERSION, META_APP_KEY, META_SCHEMA_VERSION_KEY, SETTINGS_KEY, STORES } from './schema'
import { DEFAULT_SETTINGS, type SettingsRecord } from '../types'

export type DbErrorCode = 'UNAVAILABLE' | 'OPEN_FAILED' | 'UPGRADE_FAILED' | 'TRANSACTION_FAILED' | 'REQUEST_FAILED' | 'NOT_FOUND' | 'VALIDATION_FAILED'

export class DbError extends Error {
  code: DbErrorCode
  causeValue?: unknown
  constructor(code: DbErrorCode, message: string, causeValue?: unknown) {
    super(message)
    this.name = 'DbError'
    this.code = code
    this.causeValue = causeValue
  }
}

let dbPromise: Promise<IDBDatabase> | null = null

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new DbError('REQUEST_FAILED', 'IndexedDB request failed'))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new DbError('TRANSACTION_FAILED', 'IndexedDB transaction aborted'))
  })
}

function ensureIndexedDb(): IDBFactory {
  if (typeof indexedDB === 'undefined') {
    throw new DbError('UNAVAILABLE', 'IndexedDB is not available in this environment.')
  }
  return indexedDB
}

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  const next = new Promise<IDBDatabase>((resolve, reject) => {
    let db: IDBDatabase | null = null
    try {
      const idb = ensureIndexedDb()
      const request = idb.open(DB_NAME, DB_VERSION)

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const upgradeDb = request.result
        const tx = request.transaction
        if (!tx) {
          reject(new DbError('UPGRADE_FAILED', 'Upgrade transaction missing.'))
          return
        }
        try {
          migrate(upgradeDb, tx, event.oldVersion)
        } catch (err) {
          try { tx.abort() } catch { /* ignore */ }
          reject(err instanceof DbError ? err : new DbError('UPGRADE_FAILED', 'Database migration failed.', err))
        }
      }

      request.onsuccess = () => {
        db = request.result
        db.onversionchange = () => {
          db?.close()
          dbPromise = null
        }
        resolve(db)
      }
      request.onerror = () => reject(new DbError('OPEN_FAILED', 'Failed to open Gradex database.', request.error))
      request.onblocked = () => {
        // Another tab has old version open; still wait for onsuccess when unblocked.
      }
    } catch (err) {
      reject(err instanceof DbError ? err : new DbError('OPEN_FAILED', 'Failed to open Gradex database.', err))
    }
  }).catch((err): never => {
    dbPromise = null
    throw err
  })
  dbPromise = next
  return next
}

export async function closeDatabase(): Promise<void> {
  if (!dbPromise) return
  try {
    const db = await dbPromise
    db.close()
  } finally {
    dbPromise = null
  }
}

export function resetDatabaseForTests(): void {
  dbPromise = null
}

function migrate(db: IDBDatabase, tx: IDBTransaction, oldVersion: number): void {
  if (oldVersion < 1) {
    const subjects = db.createObjectStore(STORES.subjects, { keyPath: 'id' })
    subjects.createIndex('by_name', 'name', { unique: false })
    subjects.createIndex('by_updatedAt', 'updatedAt', { unique: false })

    const templates = db.createObjectStore(STORES.templates, { keyPath: 'id' })
    templates.createIndex('by_name', 'name', { unique: false })

    db.createObjectStore(STORES.settings, { keyPath: 'key' })
    const meta = db.createObjectStore(STORES.meta, { keyPath: 'key' })

    // Seed defaults in the same upgrade transaction.
    const settingsStore = tx.objectStore(STORES.settings)
    const settingsRecord: SettingsRecord = { key: SETTINGS_KEY, ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() }
    settingsStore.put(settingsRecord)
    meta.put({ key: META_SCHEMA_VERSION_KEY, value: DB_VERSION })
    meta.put({ key: META_APP_KEY, value: 'Gradex' })
  }

  if (oldVersion < 2) {
    // Safe v1->v2: normalize existing records into explicit grading model. No period auto-mapping.
    const subjectsStore = tx.objectStore(STORES.subjects)
    const templatesStore = tx.objectStore(STORES.templates)
    const metaStore = tx.objectStore(STORES.meta)

    subjectsStore.openCursor().onsuccess = (e) => {
      const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result
      if (!cursor) return
      const value = cursor.value as any
      if (value && value.gradingModel !== 'period-v2' && value.gradingModel !== 'legacy-v1') {
        const next = { ...value, gradingModel: 'legacy-v1', components: Array.isArray(value.components) ? value.components : [] }
        cursor.update(next)
      }
      cursor.continue()
    }

    templatesStore.openCursor().onsuccess = (e) => {
      const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result
      if (!cursor) return
      const value = cursor.value as any
      if (value && value.gradingModel !== 'period-v2' && value.gradingModel !== 'legacy-v1') {
        const next = { ...value, gradingModel: 'legacy-v1', components: Array.isArray(value.components) ? value.components : [] }
        cursor.update(next)
      }
      cursor.continue()
    }

    metaStore.put({ key: META_SCHEMA_VERSION_KEY, value: 2 })
    metaStore.put({ key: 'migration_v1_to_v2', value: { status: 'completed', at: new Date().toISOString() } })
  }
}

export async function withStore<T>(storeName: string, mode: IDBTransactionMode, fn: (store: IDBObjectStore, tx: IDBTransaction) => Promise<T> | T): Promise<T> {
  const db = await openDatabase()
  const tx = db.transaction(storeName, mode)
  const store = tx.objectStore(storeName)
  try {
    const result = await fn(store, tx)
    await txDone(tx)
    return result
  } catch (err) {
    try { tx.abort() } catch { /* ignore */ }
    throw err instanceof DbError ? err : new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.', err)
  }
}

export async function withStores<T>(storeNames: string[], mode: IDBTransactionMode, fn: (stores: Record<string, IDBObjectStore>, tx: IDBTransaction) => Promise<T> | T): Promise<T> {
  const db = await openDatabase()
  const tx = db.transaction(storeNames, mode)
  const stores: Record<string, IDBObjectStore> = {}
  for (const name of storeNames) stores[name] = tx.objectStore(name)
  try {
    const result = await fn(stores, tx)
    await txDone(tx)
    return result
  } catch (err) {
    try { tx.abort() } catch { /* ignore */ }
    throw err instanceof DbError ? err : new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.', err)
  }
}

export { reqToPromise, txDone }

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

export type DbLifecycleState = 'ready' | 'blocked' | 'versionchange' | 'closed'

export type DbLifecycleEvent = {
  state: DbLifecycleState
  message?: string
}

type DbConnection = {
  promise: Promise<IDBDatabase>
  db: IDBDatabase | null
}

let dbConnection: DbConnection | null = null
let dbLifecycleStatus: DbLifecycleEvent = { state: 'ready' }
const dbLifecycleListeners = new Set<(event: DbLifecycleEvent) => void>()

function emitDbLifecycle(event: DbLifecycleEvent): void {
  dbLifecycleStatus = event
  for (const listener of dbLifecycleListeners) {
    try {
      listener(event)
    } catch {
      // Listener errors must not break IndexedDB operations.
    }
  }
}

export function getDbLifecycleStatus(): DbLifecycleEvent {
  return dbLifecycleStatus
}

export function subscribeDbLifecycle(listener: (event: DbLifecycleEvent) => void): () => void {
  dbLifecycleListeners.add(listener)
  return () => {
    dbLifecycleListeners.delete(listener)
  }
}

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

function clearCurrentConnection(connection: DbConnection | null, db?: IDBDatabase | null): void {
  if (!dbConnection) return
  if (connection && dbConnection !== connection) return
  if (db && dbConnection.db && dbConnection.db !== db) return
  dbConnection = null
}

function isClosedDbTransactionError(err: unknown): boolean {
  // InvalidStateError is the DOMException name used when transaction() is called on a closing/closed DB.
  // Name alone is not proof of every closed-handle case, so callers also require current-connection identity
  // and we use a conservative message heuristic when available.
  const name = (err as { name?: unknown } | null)?.name
  if (name !== 'InvalidStateError') return false
  const message = String((err as { message?: unknown } | null)?.message ?? '').toLowerCase()
  // If a message is present, require closed/closing signal. If absent, allow name+identity check to decide.
  if (!message) return true
  return message.includes('closed') || message.includes('closing')
}

function shouldRetryClosedDbTransactionCreation(
  attempt: number,
  err: unknown,
  connection: DbConnection | null,
  db: IDBDatabase,
): boolean {
  if (attempt !== 0) return false
  if (!isClosedDbTransactionError(err)) return false
  // Retry only when the failed DB is still the current cached connection for this operation.
  return dbConnection === connection && dbConnection?.db === db
}

export function openDatabase(): Promise<IDBDatabase> {
  if (dbConnection) return dbConnection.promise
  const connection: DbConnection = { promise: null as unknown as Promise<IDBDatabase>, db: null }
  const next = new Promise<IDBDatabase>((resolve, reject) => {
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

      request.onblocked = () => {
        if (dbConnection === connection) {
          emitDbLifecycle({
            state: 'blocked',
            message: 'A Gradex database update is waiting for another open Gradex tab or window to close.',
          })
        }
      }

      request.onsuccess = () => {
        const db = request.result
        connection.db = db

        db.onversionchange = () => {
          try { db.close() } catch { /* ignore */ }
          const wasCurrent = dbConnection === connection
          clearCurrentConnection(connection, db)
          if (wasCurrent) {
            emitDbLifecycle({
              state: 'versionchange',
              message: 'Gradex detected a database version change. The connection was closed so it can reopen safely.',
            })
          }
        }

        // onclose is not present in every TS DOM lib/browser target; set when available.
        const dbWithOnClose = db as IDBDatabase & { onclose?: ((this: IDBDatabase, ev: Event) => unknown) | null }
        dbWithOnClose.onclose = () => {
          const wasCurrent = dbConnection === connection
          clearCurrentConnection(connection, db)
          if (wasCurrent) {
            emitDbLifecycle({
              state: 'closed',
              message: 'The Gradex database connection closed. It will reopen on the next operation.',
            })
          }
        }

        if (dbConnection === connection) {
          emitDbLifecycle({ state: 'ready' })
        }
        resolve(db)
      }

      request.onerror = () => {
        const wasCurrent = dbConnection === connection
        clearCurrentConnection(connection)
        const err = new DbError('OPEN_FAILED', 'Failed to open Gradex database.', request.error)
        if (wasCurrent) {
          emitDbLifecycle({ state: 'closed', message: err.message })
        }
        reject(err)
      }
    } catch (err) {
      clearCurrentConnection(connection)
      reject(err instanceof DbError ? err : new DbError('OPEN_FAILED', 'Failed to open Gradex database.', err))
    }
  }).catch((err): never => {
    clearCurrentConnection(connection)
    throw err
  })

  connection.promise = next
  dbConnection = connection
  return next
}

export async function closeDatabase(): Promise<void> {
  const connection = dbConnection
  if (!connection) return
  try {
    const db = connection.db ?? await connection.promise
    try { db.close() } catch { /* ignore */ }
  } finally {
    clearCurrentConnection(connection)
  }
}

export function resetDatabaseForTests(): void {
  dbConnection = null
  dbLifecycleStatus = { state: 'ready' }
  dbLifecycleListeners.clear()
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

function createTransaction(
  db: IDBDatabase,
  storeNames: string | string[],
  mode: IDBTransactionMode,
): IDBTransaction {
  return db.transaction(storeNames as string[], mode)
}

export async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore, tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const connection = dbConnection
    const db = await openDatabase()
    let tx: IDBTransaction
    try {
      tx = createTransaction(db, storeName, mode)
    } catch (err) {
      // Retry only the connection/transaction-creation boundary once for a closed DB handle on the current connection.
      // Never rerun the callback. Name alone is not treated as sufficient without current-connection identity.
      if (shouldRetryClosedDbTransactionCreation(attempt, err, connection, db)) {
        clearCurrentConnection(connection, db)
        continue
      }
      throw err instanceof DbError ? err : new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.', err)
    }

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

  throw new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.')
}

export async function withStores<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  fn: (stores: Record<string, IDBObjectStore>, tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const connection = dbConnection
    const db = await openDatabase()
    let tx: IDBTransaction
    try {
      tx = createTransaction(db, storeNames, mode)
    } catch (err) {
      // Retry only the connection/transaction-creation boundary once for a closed DB handle on the current connection.
      // Never rerun the callback. Name alone is not treated as sufficient without current-connection identity.
      if (shouldRetryClosedDbTransactionCreation(attempt, err, connection, db)) {
        clearCurrentConnection(connection, db)
        continue
      }
      throw err instanceof DbError ? err : new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.', err)
    }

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

  throw new DbError('TRANSACTION_FAILED', 'IndexedDB transaction failed.')
}

export { reqToPromise, txDone }

import { reqToPromise, withStore, withStores } from '../db/client'
import { STORES } from '../db/schema'
import type { Subject } from '../types'

export const subjectsRepo = {
  async list(): Promise<Subject[]> {
    return withStore(STORES.subjects, 'readonly', async (store) => {
      const items = await reqToPromise(store.getAll() as IDBRequest<Subject[]>)
      return items.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    })
  },

  async get(id: string): Promise<Subject | undefined> {
    return withStore(STORES.subjects, 'readonly', async (store) => {
      const item = await reqToPromise(store.get(id) as IDBRequest<Subject | undefined>)
      return item ?? undefined
    })
  },

  async put(subject: Subject): Promise<void> {
    return withStore(STORES.subjects, 'readwrite', async (store) => {
      await reqToPromise(store.put(subject))
    })
  },

  async delete(id: string): Promise<void> {
    return withStore(STORES.subjects, 'readwrite', async (store) => {
      await reqToPromise(store.delete(id))
    })
  },

  async bulkPut(subjects: Subject[]): Promise<void> {
    return withStore(STORES.subjects, 'readwrite', async (store) => {
      for (const subject of subjects) {
        await reqToPromise(store.put(subject))
      }
    })
  },

  async clear(): Promise<void> {
    return withStore(STORES.subjects, 'readwrite', async (store) => {
      await reqToPromise(store.clear())
    })
  },

  async replaceAll(subjects: Subject[]): Promise<void> {
    return withStores([STORES.subjects], 'readwrite', async (stores) => {
      const store = stores[STORES.subjects]
      await reqToPromise(store.clear())
      for (const subject of subjects) {
        await reqToPromise(store.put(subject))
      }
    })
  },
}

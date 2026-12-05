import { reqToPromise, withStore } from '../db/client'
import { STORES } from '../db/schema'
import type { MetaRecord } from '../types'

export const metaRepo = {
  async get(key: string): Promise<unknown | undefined> {
    return withStore(STORES.meta, 'readonly', async (store) => {
      const record = await reqToPromise(store.get(key) as IDBRequest<MetaRecord | undefined>)
      return record?.value
    })
  },

  async put(key: string, value: unknown): Promise<void> {
    return withStore(STORES.meta, 'readwrite', async (store) => {
      await reqToPromise(store.put({ key, value } satisfies MetaRecord))
    })
  },
}

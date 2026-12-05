import { reqToPromise, withStore, withStores } from '../db/client'
import { STORES } from '../db/schema'
import type { Template } from '../types'

export const templatesRepo = {
  async list(): Promise<Template[]> {
    return withStore(STORES.templates, 'readonly', async (store) => {
      const items = await reqToPromise(store.getAll() as IDBRequest<Template[]>)
      return items.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    })
  },

  async get(id: string): Promise<Template | undefined> {
    return withStore(STORES.templates, 'readonly', async (store) => {
      const item = await reqToPromise(store.get(id) as IDBRequest<Template | undefined>)
      return item ?? undefined
    })
  },

  async put(template: Template): Promise<void> {
    return withStore(STORES.templates, 'readwrite', async (store) => {
      await reqToPromise(store.put(template))
    })
  },

  async delete(id: string): Promise<void> {
    return withStore(STORES.templates, 'readwrite', async (store) => {
      await reqToPromise(store.delete(id))
    })
  },

  async bulkPut(templates: Template[]): Promise<void> {
    return withStore(STORES.templates, 'readwrite', async (store) => {
      for (const template of templates) {
        await reqToPromise(store.put(template))
      }
    })
  },

  async clear(): Promise<void> {
    return withStore(STORES.templates, 'readwrite', async (store) => {
      await reqToPromise(store.clear())
    })
  },

  async replaceAll(templates: Template[]): Promise<void> {
    return withStores([STORES.templates], 'readwrite', async (stores) => {
      const store = stores[STORES.templates]
      await reqToPromise(store.clear())
      for (const template of templates) {
        await reqToPromise(store.put(template))
      }
    })
  },
}

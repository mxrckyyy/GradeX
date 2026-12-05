import { reqToPromise, withStore } from '../db/client'
import { SETTINGS_KEY, STORES } from '../db/schema'
import { DEFAULT_SETTINGS, type Settings, type SettingsRecord } from '../types'

export const settingsRepo = {
  async get(): Promise<Settings> {
    return withStore(STORES.settings, 'readonly', async (store) => {
      const record = await reqToPromise(store.get(SETTINGS_KEY) as IDBRequest<SettingsRecord | undefined>)
      if (!record) return { ...DEFAULT_SETTINGS }
      const { key: _key, ...settings } = record
      return { ...DEFAULT_SETTINGS, ...settings }
    })
  },

  async put(settings: Settings): Promise<void> {
    const record: SettingsRecord = { key: SETTINGS_KEY, ...settings, updatedAt: settings.updatedAt ?? new Date().toISOString() }
    return withStore(STORES.settings, 'readwrite', async (store) => {
      await reqToPromise(store.put(record))
    })
  },
}

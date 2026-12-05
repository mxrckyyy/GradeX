export const DB_NAME = 'gradex-db'
export const DB_VERSION = 1

export const STORES = {
  subjects: 'subjects',
  templates: 'templates',
  settings: 'settings',
  meta: 'meta',
} as const

export type StoreName = (typeof STORES)[keyof typeof STORES]

export const SETTINGS_KEY = 'app'
export const META_SCHEMA_VERSION_KEY = 'schemaVersion'
export const META_APP_KEY = 'app'

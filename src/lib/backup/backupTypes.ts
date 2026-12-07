import type { Settings, Subject, Template } from '../../types'

export const BACKUP_APP = 'Gradex' as const
export const BACKUP_FORMAT_VERSION = 2 as const
export const SUPPORTED_BACKUP_VERSIONS = [1, 2] as const

export type BackupPayload = {
  app: typeof BACKUP_APP
  backupVersion: number
  schemaVersion: number
  exportedAt: string
  data: {
    subjects: Subject[]
    templates: Template[]
    settings: Settings
  }
}

export type BackupPreview = {
  app: string
  backupVersion: number
  schemaVersion: number
  exportedAt: string
  subjectCount: number
  templateCount: number
  totalUnits: number
  settings: Settings
}

export type BackupValidationResult =
  | { ok: true; backup: BackupPayload; preview: BackupPreview; warnings: string[] }
  | { ok: false; errors: string[] }

export type RestoreResult = { ok: true } | { ok: false; message: string; errors?: string[] }

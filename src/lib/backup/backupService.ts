import { DB_VERSION, META_APP_KEY, META_SCHEMA_VERSION_KEY, SETTINGS_KEY, STORES } from '../../db/schema'
import { reqToPromise, withStores } from '../../db/client'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { templatesRepo } from '../../repositories/templatesRepo'
import { settingsRepo } from '../../repositories/settingsRepo'
import type { Settings, Subject, Template, SettingsRecord } from '../../types'
import { DEFAULT_SETTINGS } from '../../types'
import { validatePersistedSubject } from '../subjects/subjectService'
import { validatePersistedTemplate } from '../templates/templateService'
import { BACKUP_APP, BACKUP_FORMAT_VERSION, SUPPORTED_BACKUP_VERSIONS, type BackupPayload, type BackupPreview, type BackupValidationResult } from './backupTypes'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function normalizeSettings(settings: Settings): Settings {
  return {
    gradingScale: settings.gradingScale,
    passingMark: settings.passingMark,
    targetGrade: settings.targetGrade,
    ...(settings.updatedAt ? { updatedAt: settings.updatedAt } : {}),
  }
}

function validateSettings(value: unknown): { ok: true; settings: Settings } | { ok: false; errors: string[] } {
  if (!isObject(value)) return { ok: false, errors: ['Settings must be an object.'] }
  const errors: string[] = []
  const gradingScale = value.gradingScale
  if (gradingScale !== 'percentage' && gradingScale !== 'philippine') {
    errors.push('Settings.gradingScale must be "percentage" or "philippine".')
  }
  const passingMark = value.passingMark
  if (!isFiniteNumber(passingMark) || passingMark < 0 || passingMark > 100) {
    errors.push('Settings.passingMark must be a number between 0 and 100.')
  }
  const targetGrade = value.targetGrade
  if (!isFiniteNumber(targetGrade) || targetGrade < 0 || targetGrade > 100) {
    errors.push('Settings.targetGrade must be a number between 0 and 100.')
  }
  if (value.updatedAt !== undefined && (typeof value.updatedAt !== 'string' || !value.updatedAt)) {
    errors.push('Settings.updatedAt must be a string when present.')
  }
  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, settings: normalizeSettings(value as unknown as Settings) }
}

export async function buildBackupPayload(): Promise<BackupPayload> {
  // Read supported stores in one readonly transaction for consistency.
  const data = await withStores([STORES.subjects, STORES.templates, STORES.settings], 'readonly', async (stores) => {
    const subjects = await reqToPromise(stores[STORES.subjects].getAll() as IDBRequest<Subject[]>)
    const templates = await reqToPromise(stores[STORES.templates].getAll() as IDBRequest<Template[]>)
    const settingsRecord = await reqToPromise(stores[STORES.settings].get(SETTINGS_KEY) as IDBRequest<SettingsRecord | undefined>)
    const settings = settingsRecord ? { gradingScale: settingsRecord.gradingScale, passingMark: settingsRecord.passingMark, targetGrade: settingsRecord.targetGrade, ...(settingsRecord.updatedAt ? { updatedAt: settingsRecord.updatedAt } : {}) } : { ...DEFAULT_SETTINGS }
    return { subjects, templates, settings }
  })

  return {
    app: BACKUP_APP,
    backupVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      subjects: data.subjects,
      templates: data.templates,
      settings: normalizeSettings(data.settings),
    },
  }
}

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2)
}

export function getBackupFilename(exportedAt: string): string {
  const d = new Date(exportedAt)
  const safe = isNaN(d.getTime()) ? new Date() : d
  const pad = (n: number) => String(n).padStart(2, '0')
  const name = `gradex-backup-${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}-${pad(safe.getHours())}${pad(safe.getMinutes())}${pad(safe.getSeconds())}.json`
  return name.replace(/[^a-zA-Z0-9._-]/g, '-')
}

export function downloadBackupJson(payload: BackupPayload): void {
  const json = serializeBackup(payload)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = getBackupFilename(payload.exportedAt)
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function parseBackupJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!text || !text.trim()) return { ok: false, error: 'The selected file is empty.' }
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, error: 'The selected file is not a valid Gradex backup (invalid JSON).' }
  }
}

export function validateBackupPayload(value: unknown): BackupValidationResult {
  if (!isObject(value)) return { ok: false, errors: ['Backup root must be a JSON object.'] }
  const errors: string[] = []

  if (value.app !== BACKUP_APP) errors.push(`Unsupported backup app identifier. Expected "${BACKUP_APP}".`)
  if (!isFiniteNumber(value.backupVersion) || !Number.isInteger(value.backupVersion)) {
    errors.push('Backup version is missing or invalid.')
  } else if (!SUPPORTED_BACKUP_VERSIONS.includes(value.backupVersion as 1 | 2)) {
    errors.push(`Unsupported backup version: ${value.backupVersion}.`)
  }
  if (!isFiniteNumber(value.schemaVersion) || !Number.isInteger(value.schemaVersion) || value.schemaVersion < 1) {
    errors.push('Schema version is missing or invalid.')
  }
  if (typeof value.exportedAt !== 'string' || !value.exportedAt || isNaN(new Date(value.exportedAt).getTime())) {
    errors.push('Backup exportedAt timestamp is missing or invalid.')
  }
  if (!isObject(value.data)) {
    errors.push('Backup data is missing or invalid.')
    return { ok: false, errors }
  }
  const data = value.data
  if (!Array.isArray(data.subjects)) errors.push('Backup data.subjects must be an array.')
  if (!Array.isArray(data.templates)) errors.push('Backup data.templates must be an array.')

  const settingsResult = validateSettings(data.settings)
  if (!settingsResult.ok) errors.push(...settingsResult.errors)

  const subjects: Subject[] = []
  const templates: Template[] = []

  if (Array.isArray(data.subjects)) {
    const ids = new Set<string>()
    data.subjects.forEach((record, i) => {
      const checked = validatePersistedSubject(record)
      if (!checked.ok) {
        errors.push(`Subject ${i + 1} (${(record as any)?.id ?? 'no id'}): ${checked.issues[0]?.message ?? 'Invalid subject record.'}`)
        return
      }
      if (ids.has(checked.subject.id)) errors.push(`Duplicate subject id: ${checked.subject.id}`)
      ids.add(checked.subject.id)
      subjects.push(checked.subject)
    })
  }

  if (Array.isArray(data.templates)) {
    const ids = new Set<string>()
    data.templates.forEach((record, i) => {
      const checked = validatePersistedTemplate(record)
      if (!checked.ok) {
        errors.push(`Template ${i + 1} (${(record as any)?.id ?? 'no id'}): ${checked.issues[0]?.message ?? 'Invalid template record.'}`)
        return
      }
      if (ids.has(checked.template.id)) errors.push(`Duplicate template id: ${checked.template.id}`)
      ids.add(checked.template.id)
      templates.push(checked.template)
    })
  }

  if (errors.length > 0) return { ok: false, errors }

  const preview: BackupPreview = {
    app: BACKUP_APP,
    backupVersion: value.backupVersion as number,
    schemaVersion: value.schemaVersion as number,
    exportedAt: value.exportedAt as string,
    subjectCount: subjects.length,
    templateCount: templates.length,
    totalUnits: subjects.reduce((sum, s) => sum + s.units, 0),
    settings: (settingsResult as { ok: true; settings: Settings }).settings,
  }

  const backup: BackupPayload = {
    app: BACKUP_APP,
    backupVersion: value.backupVersion as number,
    schemaVersion: value.schemaVersion as number,
    exportedAt: value.exportedAt as string,
    data: { subjects, templates, settings: preview.settings },
  }

  return { ok: true, backup, preview, warnings: [] }
}

export async function restoreBackupPayload(payload: unknown): Promise<void> {
  // Defense-in-depth: validate before opening any destructive transaction.
  // Uses the same validation/normalization rules as backup import (supports v1/v2, legacy-v1/period-v2).
  const checked = validateBackupPayload(payload)
  if (!checked.ok) {
    const details = checked.errors.slice(0, 3).join(' ')
    throw new Error(`Backup restore failed validation: ${details || 'Invalid backup payload.'}`)
  }
  const backup = checked.backup

  // Atomic full replacement. Clears only after validation succeeds.
  await withStores([STORES.subjects, STORES.templates, STORES.settings, STORES.meta], 'readwrite', async (stores) => {
    await reqToPromise(stores[STORES.subjects].clear())
    await reqToPromise(stores[STORES.templates].clear())
    await reqToPromise(stores[STORES.settings].clear())
    // Restore rebuilds canonical metadata for the restored database (schema/app). It does not import
    // unrelated local migration-history markers such as migration_v1_to_v2.
    await reqToPromise(stores[STORES.meta].clear())

    for (const subject of backup.data.subjects) {
      await reqToPromise(stores[STORES.subjects].put(subject))
    }
    for (const template of backup.data.templates) {
      await reqToPromise(stores[STORES.templates].put(template))
    }
    const settingsRecord: SettingsRecord = { key: SETTINGS_KEY, ...normalizeSettings(backup.data.settings) }
    await reqToPromise(stores[STORES.settings].put(settingsRecord))
    await reqToPromise(stores[STORES.meta].put({ key: META_SCHEMA_VERSION_KEY, value: DB_VERSION }))
    await reqToPromise(stores[STORES.meta].put({ key: META_APP_KEY, value: BACKUP_APP }))
  })
}

export async function exportBackup(): Promise<BackupPayload> {
  const payload = await buildBackupPayload()
  // Validate generated payload before download as a safety check.
  const checked = validateBackupPayload(payload)
  if (!checked.ok) {
    throw new Error(`Backup export failed validation: ${checked.errors[0] ?? 'unknown error'}`)
  }
  downloadBackupJson(checked.backup)
  return checked.backup
}

export async function readBackupFile(file: File): Promise<BackupValidationResult> {
  const text = await file.text()
  const parsed = parseBackupJson(text)
  if (!parsed.ok) return { ok: false, errors: [parsed.error] }
  return validateBackupPayload(parsed.value)
}

import { settingsRepo } from '../../repositories/settingsRepo'
import { DEFAULT_SETTINGS, type Settings } from '../../types'

export type SettingsIssue = { field: string; message: string }
export type SettingsSaveResult =
  | { ok: true; settings: Settings }
  | { ok: false; issues: SettingsIssue[]; message: string }

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function normalizeSettings(input: Partial<Settings> | Settings): Settings {
  return {
    gradingScale: input.gradingScale as Settings['gradingScale'],
    passingMark: input.passingMark as number,
    targetGrade: input.targetGrade as number,
    ...(input.updatedAt ? { updatedAt: input.updatedAt } : {}),
  }
}

export function validateSettings(input: unknown): SettingsIssue[] {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return [{ field: 'settings', message: 'Settings must be an object.' }]
  }
  const s = input as Record<string, unknown>
  const issues: SettingsIssue[] = []

  if (s.gradingScale !== 'percentage' && s.gradingScale !== 'philippine') {
    issues.push({ field: 'gradingScale', message: 'Grading scale must be Percentage or Philippine (store-only).' })
  }
  if (!isFiniteNumber(s.passingMark) || s.passingMark < 0 || s.passingMark > 100) {
    issues.push({ field: 'passingMark', message: 'Passing mark must be a number between 0 and 100.' })
  }
  if (!isFiniteNumber(s.targetGrade) || s.targetGrade < 0 || s.targetGrade > 100) {
    issues.push({ field: 'targetGrade', message: 'Target grade must be a number between 0 and 100.' })
  }
  if (s.updatedAt !== undefined && (typeof s.updatedAt !== 'string' || !s.updatedAt.trim())) {
    issues.push({ field: 'updatedAt', message: 'updatedAt must be a non-empty string when present.' })
  }
  return issues
}

export function sanitizeSettings(input: unknown): Settings {
  const base = { ...DEFAULT_SETTINGS }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return base
  const s = input as Partial<Settings>
  const merged: Settings = {
    gradingScale: (s.gradingScale === 'percentage' || s.gradingScale === 'philippine') ? s.gradingScale : base.gradingScale,
    passingMark: isFiniteNumber(s.passingMark) && s.passingMark >= 0 && s.passingMark <= 100 ? s.passingMark : base.passingMark,
    targetGrade: isFiniteNumber(s.targetGrade) && s.targetGrade >= 0 && s.targetGrade <= 100 ? s.targetGrade : base.targetGrade,
    ...(typeof s.updatedAt === 'string' && s.updatedAt.trim() ? { updatedAt: s.updatedAt } : {}),
  }
  return merged
}

export async function loadSettings(): Promise<Settings> {
  const raw = await settingsRepo.get()
  // Repo already falls back to DEFAULT_SETTINGS; still sanitize defensively.
  return sanitizeSettings(raw)
}

export async function saveSettings(input: unknown): Promise<SettingsSaveResult> {
  const issues = validateSettings(input)
  if (issues.length > 0) {
    return { ok: false, issues, message: issues[0].message }
  }
  const value = input as Settings
  const next: Settings = {
    gradingScale: value.gradingScale,
    passingMark: value.passingMark,
    targetGrade: value.targetGrade,
    updatedAt: new Date().toISOString(),
  }
  await settingsRepo.put(next)
  return { ok: true, settings: next }
}

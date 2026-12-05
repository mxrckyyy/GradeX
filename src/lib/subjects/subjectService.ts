import { subjectsRepo } from '../../repositories/subjectsRepo'
import type { GradeComponent, Score, Subject } from '../../types'
import { validateScoreEntry, validateSubjectComponents, validateWeightTotal, validateUnits, issue, type ValidationIssue } from '../grading'

export type SaveResult<T> = { ok: true; value: T } | { ok: false; issues: ValidationIssue[]; message: string }

export function nowIso(): string {
  return new Date().toISOString()
}

export function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function normalizeScore(score: Score): Score {
  return {
    id: score.id,
    label: score.label,
    score: score.score === null ? null : score.score,
    maxScore: score.maxScore,
    ...(score.date ? { date: score.date } : {}),
  }
}

export function normalizeComponent(component: GradeComponent): GradeComponent {
  return {
    id: component.id,
    name: component.name,
    weight: component.weight,
    ...(component.dropLowest !== undefined ? { dropLowest: component.dropLowest } : {}),
    scores: Array.isArray(component.scores) ? component.scores.map(normalizeScore) : [],
  }
}

export function normalizeSubject(subject: Subject): Subject {
  return {
    id: subject.id,
    name: subject.name,
    units: subject.units,
    ...(subject.excludeFromGWA ? { excludeFromGWA: true } : {}),
    components: Array.isArray(subject.components) ? subject.components.map(normalizeComponent) : [],
    ...(subject.createdAt ? { createdAt: subject.createdAt } : {}),
    ...(subject.updatedAt ? { updatedAt: subject.updatedAt } : {}),
  }
}

export function validateSubjectDraft(input: { name: string; units: unknown; components: GradeComponent[]; excludeFromGWA?: boolean }): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!input.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject name is required.', 'name'))
  issues.push(...validateUnits(input.units))
  const compIssues = validateSubjectComponents(input.components)
  issues.push(...compIssues.issues)
  // require component names
  input.components.forEach((c, i) => {
    if (!c.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', `Component ${i + 1} name is required.`, `components.${i}.name`))
  })
  return issues
}

export function validatePersistedSubject(record: unknown): { ok: true; subject: Subject } | { ok: false; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = []
  if (!record || typeof record !== 'object') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Stored subject record is not an object.')] }
  const s = record as Partial<Subject>
  if (typeof s.id !== 'string' || !s.id) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject id is missing.', 'id'))
  if (typeof s.name !== 'string' || !s.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject name is missing.', 'name'))
  issues.push(...validateUnits(s.units))
  if (!Array.isArray(s.components)) {
    issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject components are missing.', 'components'))
  } else {
    const compValidation = validateSubjectComponents(s.components as GradeComponent[])
    issues.push(...compValidation.issues)
  }
  if (issues.length > 0) return { ok: false, issues }
  return { ok: true, subject: normalizeSubject(s as Subject) }
}

export function createEmptyComponent(): GradeComponent {
  return { id: newId('comp'), name: '', weight: 0, scores: [] }
}

export function createEmptySubjectDraft(): Omit<Subject, 'id' | 'createdAt' | 'updatedAt'> {
  return { name: '', units: 3, excludeFromGWA: false, components: [
    { id: newId('comp'), name: 'Quizzes', weight: 30, scores: [] },
    { id: newId('comp'), name: 'Midterm Exam', weight: 30, scores: [] },
    { id: newId('comp'), name: 'Final Exam', weight: 40, scores: [] },
  ] }
}

export async function createSubject(input: { name: string; units: number; excludeFromGWA: boolean; components: GradeComponent[] }): Promise<SaveResult<Subject>> {
  const components = input.components.map(normalizeComponent)
  const issues = validateSubjectDraft({ ...input, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const subject: Subject = normalizeSubject({
    id: newId('sub'),
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    components,
    createdAt: ts,
    updatedAt: ts,
  })
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function updateSubject(existing: Subject, input: { name: string; units: number; excludeFromGWA: boolean; components: GradeComponent[] }): Promise<SaveResult<Subject>> {
  const components = input.components.map(normalizeComponent)
  const issues = validateSubjectDraft({ ...input, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const subject: Subject = normalizeSubject({
    ...existing,
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    components,
    createdAt: existing.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  })
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function deleteSubject(id: string): Promise<void> {
  await subjectsRepo.delete(id)
}

export async function saveScore(subject: Subject, componentId: string, scoreInput: { id?: string; label: string; score: number | null; maxScore: number; date?: string }): Promise<SaveResult<Subject>> {
  const component = subject.components.find((c) => c.id === componentId)
  if (!component) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Component not found.', 'componentId')], message: 'Component not found.' }
  const nextScore: Score = normalizeScore({
    id: scoreInput.id ?? newId('score'),
    label: scoreInput.label.trim(),
    score: scoreInput.score,
    maxScore: scoreInput.maxScore,
    ...(scoreInput.date ? { date: scoreInput.date } : {}),
  })
  if (!nextScore.label) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Score label is required.', 'label')], message: 'Score label is required.' }
  const scoreIssues = validateScoreEntry(nextScore)
  if (scoreIssues.length > 0) return { ok: false, issues: scoreIssues, message: scoreIssues[0].message }

  const exists = component.scores.some((s) => s.id === nextScore.id)
  const nextComponents = subject.components.map((c) => {
    if (c.id !== componentId) return c
    return { ...c, scores: exists ? c.scores.map((s) => (s.id === nextScore.id ? nextScore : s)) : [...c.scores, nextScore] }
  })
  const next: Subject = normalizeSubject({ ...subject, components: nextComponents, createdAt: subject.createdAt ?? nowIso(), updatedAt: nowIso() })
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}

export async function deleteScore(subject: Subject, componentId: string, scoreId: string): Promise<SaveResult<Subject>> {
  const component = subject.components.find((c) => c.id === componentId)
  if (!component) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Component not found.', 'componentId')], message: 'Component not found.' }
  if (!component.scores.some((s) => s.id === scoreId)) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Score not found.', 'scoreId')], message: 'Score not found.' }
  const next: Subject = normalizeSubject({
    ...subject,
    components: subject.components.map((c) => c.id === componentId ? { ...c, scores: c.scores.filter((s) => s.id !== scoreId) } : c),
    createdAt: subject.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  })
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}

export function getWeightValidation(components: GradeComponent[]) {
  return validateWeightTotal(components.map((c) => c.weight))
}

export function toSafeNumber(value: string): number {
  if (value.trim() === '') return NaN
  return Number(value)
}

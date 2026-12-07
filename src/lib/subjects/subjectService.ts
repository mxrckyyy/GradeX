import { subjectsRepo } from '../../repositories/subjectsRepo'
import type { GradeComponent, GradingPeriod, GradingPeriodId, LegacySubject, PeriodV2Subject, Score, Subject } from '../../types'
import { calculatePeriodGrade, createEmptyPeriodV2Structure, validateClassStandingCategories, validateMajorExam, validateScoreEntry, validateSubjectComponents, validateWeightTotal, validateUnits, issue, type ValidationIssue } from '../grading'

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

function normalizePeriod(period: GradingPeriod): GradingPeriod {
  return {
    id: period.id,
    label: period.label,
    classStandingCategories: Array.isArray(period.classStandingCategories)
      ? period.classStandingCategories.map((c) => ({ id: c.id, name: c.name, weight: c.weight, ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}), scores: Array.isArray(c.scores) ? c.scores.map(normalizeScore) : [] }))
      : [],
    majorExam: { id: period.majorExam.id, label: period.majorExam.label, score: period.majorExam.score === null ? null : period.majorExam.score, maxScore: period.majorExam.maxScore, ...(period.majorExam.date ? { date: period.majorExam.date } : {}) },
  }
}

export function normalizeSubject(subject: Subject): Subject {
  const base = {
    id: subject.id,
    name: subject.name,
    units: subject.units,
    ...(subject.excludeFromGWA ? { excludeFromGWA: true } : {}),
    ...(subject.createdAt ? { createdAt: subject.createdAt } : {}),
    ...(subject.updatedAt ? { updatedAt: subject.updatedAt } : {}),
    ...(subject.migration ? { migration: subject.migration } : {}),
  }
  if (subject.gradingModel === 'period-v2') {
    return {
      ...base,
      gradingModel: 'period-v2',
      gradingPeriods: Array.isArray(subject.gradingPeriods) ? (subject.gradingPeriods ?? []).map(normalizePeriod) : createEmptyPeriodV2Structure(),
      legacyComponents: Array.isArray(subject.legacyComponents) ? subject.legacyComponents.map(normalizeComponent) : undefined,
      components: [],
    }
  }
  // legacy-v1 (or missing discriminator from old records)
  const legacyComponents = Array.isArray((subject as any).legacyComponents) ? (subject as any).legacyComponents.map(normalizeComponent) : undefined
  const components = Array.isArray(subject.components) ? subject.components.map(normalizeComponent) : []
  return {
    ...base,
    gradingModel: 'legacy-v1',
    components,
    ...(legacyComponents ? { legacyComponents } : {}),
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

function validatePeriodStructure(period: GradingPeriod, label: string): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!period || (period.id !== 'prelim' && period.id !== 'midterm' && period.id !== 'final')) issues.push(issue('MISSING_REQUIRED_INPUT', `${label} id is invalid.`))
  issues.push(...validateClassStandingCategories(period.classStandingCategories ?? []).map((i) => ({ ...i, message: `${label}: ${i.message}` })))
  issues.push(...validateMajorExam(period.majorExam).map((i) => ({ ...i, message: `${label} Major Exam: ${i.message}` })))
  return issues
}

export function validatePeriodV2Subject(subject: Pick<PeriodV2Subject, 'name' | 'units' | 'gradingPeriods'>): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!subject.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject name is required.', 'name'))
  issues.push(...validateUnits(subject.units))
  const periods = subject.gradingPeriods ?? []
  const ids = new Set(periods.map((p) => p.id))
  for (const id of ['prelim', 'midterm', 'final'] as GradingPeriodId[]) {
    if (!ids.has(id)) issues.push(issue('MISSING_REQUIRED_INPUT', `Missing ${id} period.`))
  }
  for (const p of periods) issues.push(...validatePeriodStructure(p, p.label || p.id))
  return issues
}

export function validatePersistedSubject(record: unknown): { ok: true; subject: Subject } | { ok: false; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = []
  if (!record || typeof record !== 'object') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Stored subject record is not an object.')] }
  const s = record as any
  if (typeof s.id !== 'string' || !s.id) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject id is missing.', 'id'))
  if (typeof s.name !== 'string' || !s.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject name is missing.', 'name'))
  issues.push(...validateUnits(s.units))
  const model = s.gradingModel === 'period-v2' ? 'period-v2' : 'legacy-v1'
  if (model === 'period-v2') {
    if (!Array.isArray(s.gradingPeriods)) issues.push(issue('MISSING_REQUIRED_INPUT', 'Period grading data is missing.', 'gradingPeriods'))
    else issues.push(...validatePeriodV2Subject({ name: s.name ?? '', units: s.units, gradingPeriods: s.gradingPeriods }))
  } else {
    if (!Array.isArray(s.components)) {
      issues.push(issue('MISSING_REQUIRED_INPUT', 'Subject components are missing.', 'components'))
    } else {
      const compValidation = validateSubjectComponents(s.components as GradeComponent[])
      issues.push(...compValidation.issues)
    }
  }
  if (issues.length > 0) return { ok: false, issues }
  return { ok: true, subject: normalizeSubject(s as Subject) }
}

export function createEmptyComponent(): GradeComponent {
  return { id: newId('comp'), name: '', weight: 0, scores: [] }
}

export function createEmptySubjectDraft(): Omit<LegacySubject, 'id' | 'createdAt' | 'updatedAt'> {
  return { gradingModel: 'legacy-v1', name: '', units: 3, excludeFromGWA: false, components: [
    { id: newId('comp'), name: 'Quizzes', weight: 30, scores: [] },
    { id: newId('comp'), name: 'Midterm Exam', weight: 30, scores: [] },
    { id: newId('comp'), name: 'Final Exam', weight: 40, scores: [] },
  ] }
}

export function createEmptyPeriodV2SubjectDraft(): Omit<PeriodV2Subject, 'id' | 'createdAt' | 'updatedAt'> {
  return { gradingModel: 'period-v2', name: '', units: 3, excludeFromGWA: false, gradingPeriods: createEmptyPeriodV2Structure(), components: [] }
}

export async function createSubject(input: { name: string; units: number; excludeFromGWA: boolean; components: GradeComponent[] }): Promise<SaveResult<Subject>> {
  const components = input.components.map(normalizeComponent)
  const issues = validateSubjectDraft({ ...input, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const subject: Subject = normalizeSubject({
    id: newId('sub'),
    gradingModel: 'legacy-v1',
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    components,
    createdAt: ts,
    updatedAt: ts,
  } as Subject)
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function updateSubject(existing: Subject, input: { name: string; units: number; excludeFromGWA: boolean; components: GradeComponent[] }): Promise<SaveResult<Subject>> {
  if (existing.gradingModel === 'period-v2') {
    return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'This subject uses period grading. Edit it from the period grading screen.', 'gradingModel')], message: 'This subject uses period grading.' }
  }
  const components = input.components.map(normalizeComponent)
  const issues = validateSubjectDraft({ ...input, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const subject: Subject = normalizeSubject({
    ...existing,
    gradingModel: 'legacy-v1',
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    components,
    createdAt: existing.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  } as Subject)
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function createPeriodV2Subject(input: { name: string; units: number; excludeFromGWA: boolean; gradingPeriods: GradingPeriod[] }): Promise<SaveResult<Subject>> {
  const issues = validatePeriodV2Subject({ name: input.name, units: input.units, gradingPeriods: input.gradingPeriods })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const subject: Subject = normalizeSubject({
    id: newId('sub'),
    gradingModel: 'period-v2',
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    gradingPeriods: input.gradingPeriods,
    components: [],
    createdAt: ts,
    updatedAt: ts,
  } as Subject)
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function updatePeriodV2Subject(existing: Subject, input: { name: string; units: number; excludeFromGWA: boolean; gradingPeriods: GradingPeriod[] }): Promise<SaveResult<Subject>> {
  if (existing.gradingModel !== 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Subject is not period-v2.', 'gradingModel')], message: 'Subject is not using period grading.' }
  const issues = validatePeriodV2Subject({ name: input.name, units: input.units, gradingPeriods: input.gradingPeriods })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const subject: Subject = normalizeSubject({
    ...existing,
    gradingModel: 'period-v2',
    name: input.name.trim(),
    units: input.units,
    excludeFromGWA: input.excludeFromGWA,
    gradingPeriods: input.gradingPeriods,
    components: [],
    createdAt: existing.createdAt ?? nowIso(),
    updatedAt: nowIso(),
  } as Subject)
  await subjectsRepo.put(subject)
  return { ok: true, value: subject }
}

export async function deleteSubject(id: string): Promise<void> {
  await subjectsRepo.delete(id)
}

export async function saveScore(subject: Subject, componentId: string, scoreInput: { id?: string; label: string; score: number | null; maxScore: number; date?: string }): Promise<SaveResult<Subject>> {
  if (subject.gradingModel === 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Use period grading score entry.', 'gradingModel')], message: 'This subject uses period grading.' }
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
  if (subject.gradingModel === 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Use period grading score entry.', 'gradingModel')], message: 'This subject uses period grading.' }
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
export async function savePeriodCategoryScore(subject: Subject, periodId: GradingPeriodId, categoryId: string, scoreInput: { id?: string; label: string; score: number | null; maxScore: number; date?: string }): Promise<SaveResult<Subject>> {
  if (subject.gradingModel !== 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Subject is not period-v2.', 'gradingModel')], message: 'Subject is not using period grading.' }
  const period = (subject.gradingPeriods ?? []).find((p) => p.id === periodId)
  const category = period?.classStandingCategories.find((c) => c.id === categoryId)
  if (!period || !category) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Category not found.')], message: 'Category not found.' }
  const nextScore: Score = normalizeScore({ id: scoreInput.id ?? newId('score'), label: scoreInput.label.trim(), score: scoreInput.score, maxScore: scoreInput.maxScore, ...(scoreInput.date ? { date: scoreInput.date } : {}) })
  if (!nextScore.label) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Score label is required.', 'label')], message: 'Score label is required.' }
  const scoreIssues = validateScoreEntry(nextScore)
  if (scoreIssues.length > 0) return { ok: false, issues: scoreIssues, message: scoreIssues[0].message }
  const exists = category.scores.some((s) => s.id === nextScore.id)
  const next: Subject = normalizeSubject({
    ...subject,
    gradingPeriods: (subject.gradingPeriods ?? []).map((p) => p.id !== periodId ? p : ({
      ...p,
      classStandingCategories: p.classStandingCategories.map((c) => c.id !== categoryId ? c : ({ ...c, scores: exists ? c.scores.map((s) => s.id === nextScore.id ? nextScore : s) : [...c.scores, nextScore] })),
    })),
    updatedAt: nowIso(),
  } as Subject)
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}

export async function deletePeriodCategoryScore(subject: Subject, periodId: GradingPeriodId, categoryId: string, scoreId: string): Promise<SaveResult<Subject>> {
  if (subject.gradingModel !== 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Subject is not period-v2.', 'gradingModel')], message: 'Subject is not using period grading.' }
  const period = (subject.gradingPeriods ?? []).find((p) => p.id === periodId)
  const category = period?.classStandingCategories.find((c) => c.id === categoryId)
  if (!period || !category) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Category not found.')], message: 'Category not found.' }
  if (!category.scores.some((s) => s.id === scoreId)) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Score not found.')], message: 'Score not found.' }
  const next: Subject = normalizeSubject({
    ...subject,
    gradingPeriods: (subject.gradingPeriods ?? []).map((p) => p.id !== periodId ? p : ({
      ...p,
      classStandingCategories: p.classStandingCategories.map((c) => c.id !== categoryId ? c : ({ ...c, scores: c.scores.filter((s) => s.id !== scoreId) })),
    })),
    updatedAt: nowIso(),
  } as Subject)
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}

export async function saveMajorExamScore(subject: Subject, periodId: GradingPeriodId, input: { score: number | null; maxScore: number; date?: string }): Promise<SaveResult<Subject>> {
  if (subject.gradingModel !== 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Subject is not period-v2.', 'gradingModel')], message: 'Subject is not using period grading.' }
  const period = (subject.gradingPeriods ?? []).find((p) => p.id === periodId)
  if (!period) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Period not found.')], message: 'Period not found.' }
  const nextExam = { ...period.majorExam, score: input.score, maxScore: input.maxScore, ...(input.date ? { date: input.date } : {}) }
  delete (nextExam as any).date
  if (input.date) (nextExam as any).date = input.date
  const examIssues = validateMajorExam(nextExam)
  if (examIssues.length > 0) return { ok: false, issues: examIssues, message: examIssues[0].message }
  const next: Subject = normalizeSubject({
    ...subject,
    gradingPeriods: (subject.gradingPeriods ?? []).map((p) => p.id !== periodId ? p : ({ ...p, majorExam: nextExam })),
    updatedAt: nowIso(),
  } as Subject)
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}
export type LegacyMappingDestination =
  | { type: 'class-standing'; periodId: GradingPeriodId }
  | { type: 'major-exam'; periodId: GradingPeriodId }
  | { type: 'unmapped' }

export type LegacyComponentMapping = { componentId: string; destination: LegacyMappingDestination }

export function canMapComponentToMajorExam(component: GradeComponent): { ok: true } | { ok: false; reason: string } {
  if ((component.dropLowest ?? 0) > 0) return { ok: false, reason: 'Components with drop-lowest cannot be mapped to a single Major Exam score.' }
  if (component.scores.length > 1) return { ok: false, reason: 'Major Exam accepts one score entry. This component has multiple scores.' }
  return { ok: true }
}

export async function migrateLegacySubjectToPeriodV2(existing: Subject, mappings: LegacyComponentMapping[]): Promise<SaveResult<Subject>> {
  if (existing.gradingModel !== 'legacy-v1') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Only legacy subjects can be migrated.')], message: 'Subject is not legacy.' }
  const byId = new Map(existing.components.map((c) => [c.id, c]))
  for (const m of mappings) {
    if (!byId.has(m.componentId)) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Unknown component mapping.')], message: 'Unknown component mapping.' }
    if (m.destination.type === 'major-exam') {
      const check = canMapComponentToMajorExam(byId.get(m.componentId)!)
      if (!check.ok) return { ok: false, issues: [issue('INVALID_SCORE', check.reason)], message: check.reason }
    }
  }
  const periods = createEmptyPeriodV2Structure()
  // start with empty categories; copy mapped components as categories or exam scores
  for (const m of mappings) {
    const comp = byId.get(m.componentId)!
    if (m.destination.type === 'unmapped') continue
    const periodId = m.destination.type === 'class-standing' ? m.destination.periodId : m.destination.periodId
    const period = periods.find((p) => p.id === periodId)!
    if (m.destination.type === 'class-standing') {
      period.classStandingCategories.push({
        id: newId('cat'),
        name: comp.name,
        weight: comp.weight, // copied as starting point; user must review/adjust to total 100% of class standing
        ...(comp.dropLowest !== undefined ? { dropLowest: comp.dropLowest } : {}),
        scores: comp.scores.map((s) => ({ ...normalizeScore(s), id: newId('score') })),
      })
    } else {
      const src = comp.scores[0]
      period.majorExam = {
        ...period.majorExam,
        score: src ? src.score : null,
        maxScore: src ? src.maxScore : 100,
        ...(src?.date ? { date: src.date } : {}),
      }
    }
  }
  // validate structure (weights may be invalid; caller/UI should show review). We still block save on invalid.
  const issues = validatePeriodV2Subject({ name: existing.name, units: existing.units, gradingPeriods: periods })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }

  const ts = nowIso()
  const next: Subject = normalizeSubject({
    ...existing,
    gradingModel: 'period-v2',
    gradingPeriods: periods,
    components: [], // no longer authoritative
    legacyComponents: existing.components.map(normalizeComponent),
    migration: { source: 'legacy-v1', mappedByUser: true, migratedAt: ts, notes: 'Migrated from flat components by explicit user mapping. Legacy source preserved.' },
    createdAt: existing.createdAt ?? ts,
    updatedAt: ts,
  } as Subject)
  await subjectsRepo.put(next)
  return { ok: true, value: next }
}

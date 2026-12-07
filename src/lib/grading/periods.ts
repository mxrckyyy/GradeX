import type { ClassStandingCategory, GradingPeriod, GradingPeriodId, MajorExam, Score, Subject } from '../../types'
import { calculateComponentPercent } from './component'
import { issue } from './validation'
import type { CalcResult, ValidationIssue } from './types'
import { validateScoreEntry, validateDropCount, validateComponentWeight, validateWeightTotal } from './validation'

export const PERIOD_IDS: GradingPeriodId[] = ['prelim', 'midterm', 'final']
export const PERIOD_LABELS: Record<GradingPeriodId, string> = { prelim: 'Prelim', midterm: 'Midterm', final: 'Final' }
export const PERIOD_WEIGHTS: Record<GradingPeriodId, number> = { prelim: 20, midterm: 30, final: 50 }
export const CLASS_STANDING_WEIGHT = 60
export const MAJOR_EXAM_WEIGHT = 40

export type PeriodComputation = {
  periodId: GradingPeriodId
  label: string
  classStanding: number | null
  majorExamPercent: number | null
  periodGrade: number | null
  classStandingWeightTotal: number
  classStandingValid: boolean
  issues: ValidationIssue[]
}

export type OverallComputation = {
  overall: number | null
  periods: PeriodComputation[]
  issues: ValidationIssue[]
}

export function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${prefix}-${crypto.randomUUID()}`
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function createDefaultGradingPeriods(): GradingPeriod[] {
  // New period-v2 subjects start with empty Class Standing categories (user configures them).
  return PERIOD_IDS.map((id) => ({
    id,
    label: PERIOD_LABELS[id],
    classStandingCategories: [],
    majorExam: { id: newId('exam'), label: `${PERIOD_LABELS[id]} Exam`, score: null, maxScore: 100 },
  }))
}

export function validateMajorExam(exam: MajorExam): ValidationIssue[] {
  const score: Score = { id: exam.id, label: exam.label || 'Major Exam', score: exam.score, maxScore: exam.maxScore }
  return validateScoreEntry(score, 'Major Exam')
}

export function calculateMajorExamPercent(exam: MajorExam): CalcResult<number | null> {
  const issues = validateMajorExam(exam)
  if (issues.length > 0) return { ok: false, reason: 'INVALID_INPUT', issues }
  if (exam.score === null) return { ok: true, value: null }
  if (exam.maxScore <= 0) return { ok: false, reason: 'INVALID_INPUT', issues: [issue('INVALID_MAX_SCORE', 'Major Exam max score must be greater than 0.', 'maxScore')] }
  return { ok: true, value: (exam.score / exam.maxScore) * 100 }
}

export function validateClassStandingCategories(categories: ClassStandingCategory[]): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!Array.isArray(categories) || categories.length === 0) {
    issues.push(issue('MISSING_REQUIRED_INPUT', 'Add at least one Class Standing category.', 'classStandingCategories'))
    return issues
  }
  categories.forEach((c, i) => {
    const label = `Category ${i + 1}`
    if (!c.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', `${label} name is required.`, `${label}.name`))
    issues.push(...validateComponentWeight(c.weight, `${label}.weight`).map((x) => ({ ...x, field: `${label}.weight` })))
    issues.push(...validateDropCount(c.dropLowest, `${label}.dropLowest`))
    if (!Array.isArray(c.scores)) issues.push(issue('MISSING_REQUIRED_INPUT', `${label} scores must be an array.`, `${label}.scores`))
    else c.scores.forEach((s, si) => issues.push(...validateScoreEntry(s, `${label} score ${si + 1} (${s?.label ?? 'unlabeled'})`)))
  })
  const weightValidation = validateWeightTotal(categories.map((c) => c.weight))
  issues.push(...weightValidation.issues)
  return issues
}

export function calculateClassStanding(categories: ClassStandingCategory[]): CalcResult<{ value: number | null; weightTotal: number }> {
  const issues = validateClassStandingCategories(categories)
  if (issues.length > 0) return { ok: false, reason: 'INVALID_INPUT', issues }

  let weightedSum = 0
  let weightDone = 0
  let weightTotal = 0
  for (const c of categories) {
    weightTotal += c.weight
    const r = calculateComponentPercent({ id: c.id, name: c.name, weight: c.weight, dropLowest: c.dropLowest, scores: c.scores })
    if (!r.ok) return { ok: false, reason: 'INVALID_INPUT', issues: r.issues }
    if (r.value.percent !== null) {
      weightedSum += r.value.percent * c.weight
      weightDone += c.weight
    }
  }
  if (weightDone <= 0) return { ok: true, value: { value: null, weightTotal } }
  // Category percentages are already 0-100; weights total 100 of class standing.
  return { ok: true, value: { value: weightedSum / weightTotal, weightTotal } }
}

export function calculatePeriodGrade(period: GradingPeriod): PeriodComputation {
  const issues: ValidationIssue[] = []
  const catValidation = validateClassStandingCategories(period.classStandingCategories)
  issues.push(...catValidation)
  const examValidation = validateMajorExam(period.majorExam)
  issues.push(...examValidation)
  const weightTotal = period.classStandingCategories.reduce((s, c) => s + (typeof c.weight === 'number' ? c.weight : 0), 0)
  const classStandingValid = catValidation.length === 0
  if (issues.length > 0) {
    return { periodId: period.id, label: period.label, classStanding: null, majorExamPercent: null, periodGrade: null, classStandingWeightTotal: weightTotal, classStandingValid, issues }
  }

  const cs = calculateClassStanding(period.classStandingCategories)
  const exam = calculateMajorExamPercent(period.majorExam)
  if (!cs.ok || !exam.ok) {
    return { periodId: period.id, label: period.label, classStanding: null, majorExamPercent: null, periodGrade: null, classStandingWeightTotal: weightTotal, classStandingValid, issues: [...(cs.ok ? [] : cs.issues), ...(exam.ok ? [] : exam.issues)] }
  }

  const classStanding = cs.value.value
  const majorExamPercent = exam.value
  const periodGrade = (classStanding === null || majorExamPercent === null)
    ? null
    : (classStanding * (CLASS_STANDING_WEIGHT / 100)) + (majorExamPercent * (MAJOR_EXAM_WEIGHT / 100))

  return { periodId: period.id, label: period.label, classStanding, majorExamPercent, periodGrade, classStandingWeightTotal: weightTotal, classStandingValid: true, issues: [] }
}

export function calculateOverallSubjectGrade(periods: GradingPeriod[]): OverallComputation {
  const issues: ValidationIssue[] = []
  const results = PERIOD_IDS.map((id) => {
    const p = periods.find((x) => x.id === id)
    if (!p) {
      return { periodId: id, label: PERIOD_LABELS[id], classStanding: null, majorExamPercent: null, periodGrade: null, classStandingWeightTotal: 0, classStandingValid: false, issues: [issue('MISSING_REQUIRED_INPUT', `${PERIOD_LABELS[id]} period is missing.`)] }
    }
    return calculatePeriodGrade(p)
  })
  for (const r of results) issues.push(...r.issues)

  // Approved rule: overall grade is unavailable until Prelim, Midterm, and Final all have valid grades.
  const allComplete = results.every((r) => r.periodGrade !== null && r.issues.length === 0)
  if (!allComplete) {
    return { overall: null, periods: results, issues }
  }
  let weighted = 0
  for (const r of results) {
    weighted += (r.periodGrade as number) * PERIOD_WEIGHTS[r.periodId]
  }
  return { overall: weighted / 100, periods: results, issues }
}

export function createEmptyPeriodV2Structure(): GradingPeriod[] {
  return createDefaultGradingPeriods()
}

// NOTE: legacy flat components must NOT be auto-mapped into periods. Mapping is an explicit user action
// that copies selected records into a new period-v2 structure while preserving the legacy source.
export function migrateLegacySubjectToPeriods(_subject: Subject): GradingPeriod[] {
  return createEmptyPeriodV2Structure()
}

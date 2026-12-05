import type { GradeComponent } from '../../types'
import { calculateSubjectPrediction } from './subject'
import { validateUnits, issue } from './validation'
import type { ValidationIssue } from './types'
import type { GwaResult, GwaSubjectInput } from './types'

export function calculateGwa(subjects: GwaSubjectInput[]): GwaResult {
  const issues: ValidationIssue[] = []
  const included: Array<{ id: string; units: number; currentGrade: number }> = []
  const excluded: string[] = []

  if (!Array.isArray(subjects)) {
    return { gwa: null, totalUnits: 0, includedSubjects: [], excludedSubjectIds: [], issues: [issue('MISSING_REQUIRED_INPUT', 'Subjects must be an array.', 'subjects')] }
  }

  for (const s of subjects) {
    const unitIssues = validateUnits(s.units)
    if (unitIssues.length > 0) {
      issues.push(...unitIssues.map((e) => ({ ...e, field: `subject(${s.id}).units` })))
      // invalid units -> cannot be included safely
      excluded.push(s.id)
      continue
    }
    if (s.excludeFromGWA === true) {
      excluded.push(s.id)
      continue
    }
    if (s.currentGrade === null || !Number.isFinite(s.currentGrade)) {
      excluded.push(s.id)
      continue
    }
    included.push({ id: s.id, units: s.units, currentGrade: s.currentGrade })
  }

  const totalUnits = included.reduce((sum, s) => sum + s.units, 0)
  if (totalUnits <= 0 || included.length === 0) {
    return { gwa: null, totalUnits: 0, includedSubjects: [], excludedSubjectIds: excluded, issues }
  }

  const weightedSum = included.reduce((sum, s) => sum + s.currentGrade * s.units, 0)
  const gwa = weightedSum / totalUnits

  return { gwa, totalUnits, includedSubjects: included, excludedSubjectIds: excluded, issues }
}

export type SubjectForGwa = {
  id: string
  name?: string
  units: number
  excludeFromGWA?: boolean
  components: GradeComponent[]
}

export function calculateGwaFromSubjects(subjects: SubjectForGwa[]): GwaResult {
  const inputs: GwaSubjectInput[] = []
  const issues: ValidationIssue[] = []
  const excluded: string[] = []

  for (const s of subjects) {
    const unitIssues = validateUnits(s.units)
    if (s.excludeFromGWA === true) {
      inputs.push({ id: s.id, name: s.name, units: s.units, excludeFromGWA: true, currentGrade: null })
      continue
    }
    if (unitIssues.length > 0) {
      issues.push(...unitIssues.map((e) => ({ ...e, field: `subject(${s.id}).units` })))
      excluded.push(s.id)
      continue
    }
    const pred = calculateSubjectPrediction(s.components)
    const currentGrade = pred.ok ? pred.value.current : null
    inputs.push({ id: s.id, name: s.name, units: s.units, excludeFromGWA: s.excludeFromGWA, currentGrade })
  }

  const result = calculateGwa(inputs)
  // merge issues (avoid duplicates is not critical; keep clear)
  return { ...result, issues: [...issues, ...result.issues], excludedSubjectIds: Array.from(new Set([...excluded, ...result.excludedSubjectIds])) }
}


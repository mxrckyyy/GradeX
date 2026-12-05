import type { GradeComponent, Score, Subject } from '../../types'

export type { GradeComponent, Score, Subject }

export const WEIGHT_TOLERANCE = 0.01
export const EPSILON = 1e-9

export type ValidationErrorCode =
  | 'INVALID_SCORE'
  | 'INVALID_MAX_SCORE'
  | 'INVALID_COMPONENT_WEIGHT'
  | 'INVALID_TOTAL_WEIGHT'
  | 'INVALID_DROP_COUNT'
  | 'INVALID_UNITS'
  | 'INVALID_TARGET'
  | 'MISSING_REQUIRED_INPUT'
  | 'INSUFFICIENT_GRADING_DATA'
  | 'IMPOSSIBLE_TARGET'
  | 'UNAVAILABLE_CALCULATION'

export type ValidationIssue = {
  code: ValidationErrorCode
  message: string
  field?: string
}

export type ValidationResult = {
  valid: boolean
  issues: ValidationIssue[]
}

export type CalcUnavailableReason =
  | 'INVALID_INPUT'
  | 'INSUFFICIENT_DATA'
  | 'NO_RECORDED_SCORES'
  | 'NO_REMAINING_WORK'
  | 'NO_ELIGIBLE_SUBJECTS'

export type CalcResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: CalcUnavailableReason; issues: ValidationIssue[] }

export type WeightValidation = {
  valid: boolean
  total: number
  difference: number // total - 100
  missing: number // amount needed to reach 100 (0 if not missing)
  excessive: number // amount above 100 (0 if not excessive)
  issues: ValidationIssue[]
}

export type ComponentPercentResult = {
  componentId: string
  name: string
  weight: number
  percent: number | null // null when no valid recorded scores
  earned: number
  possible: number
  recordedCount: number
  droppedCount: number
  droppedScoreIds: string[]
  retainedScoreIds: string[]
}

export type SubjectPrediction = {
  current: number | null
  pessimistic: number | null
  realistic: number | null
  optimistic: number | null
  progress: number // 0-100 (percent of weight completed)
  remainingWeight: number
  weightDone: number
  weightedDone: number
  totalWeight: number
  components: ComponentPercentResult[]
}

export type RequiredScoreResult = {
  target: number
  needed: number | null
  secured: boolean
  impossible: boolean
  noRemainingWork: boolean
  remainingWeight: number
  weightedDone: number
  totalWeight: number
  issues: ValidationIssue[]
}

export type GwaSubjectInput = {
  id: string
  name?: string
  units: number
  excludeFromGWA?: boolean
  currentGrade: number | null
}

export type GwaResult = {
  gwa: number | null
  totalUnits: number
  includedSubjects: Array<{ id: string; units: number; currentGrade: number }>
  excludedSubjectIds: string[]
  issues: ValidationIssue[]
}

import { EPSILON, WEIGHT_TOLERANCE, type ValidationIssue, type ValidationResult, type WeightValidation } from './types'
import type { GradeComponent, Score } from '../../types'

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function issue(code: ValidationIssue['code'], message: string, field?: string): ValidationIssue {
  return { code, message, field }
}

export function okValidation(): ValidationResult {
  return { valid: true, issues: [] }
}

export function invalid(issues: ValidationIssue[]): ValidationResult {
  return { valid: issues.length === 0, issues }
}

export function validateScoreEntry(score: Score, context?: string): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const prefix = context ? `${context}: ` : ''
  if (!score || typeof score !== 'object') {
    return [issue('INVALID_SCORE', `${prefix}Score entry is missing or invalid.`, 'score')]
  }
  if (!isFiniteNumber(score.maxScore) || score.maxScore <= 0) {
    issues.push(issue('INVALID_MAX_SCORE', `${prefix}Maximum possible points must be a finite number greater than 0.`, 'maxScore'))
  }
  if (score.score === null) {
    // missing score is valid
    return issues
  }
  if (!isFiniteNumber(score.score)) {
    issues.push(issue('INVALID_SCORE', `${prefix}Score must be a finite number, 0, or null (not recorded).`, 'score'))
    return issues
  }
  if (score.score < 0) {
    issues.push(issue('INVALID_SCORE', `${prefix}Score must not be negative.`, 'score'))
  }
  if (isFiniteNumber(score.maxScore) && score.maxScore > 0 && score.score > score.maxScore) {
    issues.push(issue('INVALID_SCORE', `${prefix}Score must not exceed maximum possible points.`, 'score'))
  }
  return issues
}

export function validateDropCount(value: unknown, field = 'dropLowest'): ValidationIssue[] {
  if (value === undefined || value === null) return []
  if (typeof value !== 'number' || !Number.isFinite(value) || Number.isNaN(value)) {
    return [issue('INVALID_DROP_COUNT', 'Drop count must be a finite integer.', field)]
  }
  if (!Number.isInteger(value)) {
    return [issue('INVALID_DROP_COUNT', 'Drop count must be an integer (no decimals).', field)]
  }
  if (value < 0) {
    return [issue('INVALID_DROP_COUNT', 'Drop count must not be negative.', field)]
  }
  // Infinity/NaN already caught above
  return []
}

export function validateComponentWeight(weight: unknown, field = 'weight'): ValidationIssue[] {
  if (!isFiniteNumber(weight)) {
    return [issue('INVALID_COMPONENT_WEIGHT', 'Component weight must be a finite number.', field)]
  }
  if (weight < 0) {
    return [issue('INVALID_COMPONENT_WEIGHT', 'Component weight must not be negative.', field)]
  }
  if (weight > 100) {
    return [issue('INVALID_COMPONENT_WEIGHT', 'Component weight must not exceed 100.', field)]
  }
  return []
}

export function validateComponent(component: GradeComponent, index?: number): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const label = typeof index === 'number' ? `Component ${index + 1}` : 'Component'
  if (!component || typeof component !== 'object') {
    return [issue('MISSING_REQUIRED_INPUT', `${label} is missing or invalid.`)]
  }
  issues.push(...validateComponentWeight(component.weight, `${label}.weight`))
  issues.push(...validateDropCount(component.dropLowest, `${label}.dropLowest`))
  if (!Array.isArray(component.scores)) {
    issues.push(issue('MISSING_REQUIRED_INPUT', `${label} scores must be an array.`, `${label}.scores`))
    return issues
  }
  component.scores.forEach((s, i) => {
    issues.push(...validateScoreEntry(s, `${label} score ${i + 1} (${s?.label ?? 'unlabeled'})`))
  })
  return issues
}

export function validateWeightTotal(weights: number[]): WeightValidation {
  const issues: ValidationIssue[] = []
  if (weights.length === 0) {
    issues.push(issue('INVALID_TOTAL_WEIGHT', 'At least one grading component is required.', 'components'))
    return { valid: false, total: 0, difference: -100, missing: 100, excessive: 0, issues }
  }
  for (const w of weights) {
    if (!isFiniteNumber(w)) {
      issues.push(issue('INVALID_COMPONENT_WEIGHT', 'Component weight must be a finite number.', 'weight'))
      return { valid: false, total: NaN, difference: NaN, missing: 0, excessive: 0, issues }
    }
  }
  const total = weights.reduce((a, b) => a + b, 0)
  const difference = total - 100
  const absDiff = Math.abs(difference)
  const valid = absDiff <= WEIGHT_TOLERANCE + EPSILON
  if (!valid) {
    const missing = difference < 0 ? Math.abs(difference) : 0
    const excessive = difference > 0 ? difference : 0
    issues.push(issue(
      'INVALID_TOTAL_WEIGHT',
      missing > 0
        ? `Component weights total ${total}%. Add ${missing}% to reach 100%.`
        : `Component weights total ${total}%. Remove ${excessive}% to reach 100%.`,
      'totalWeight',
    ))
  }
  return {
    valid,
    total,
    difference,
    missing: difference < -WEIGHT_TOLERANCE ? Math.abs(difference) : 0,
    excessive: difference > WEIGHT_TOLERANCE ? difference : 0,
    issues,
  }
}

export function validateSubjectComponents(components: GradeComponent[]): ValidationResult {
  const issues: ValidationIssue[] = []
  if (!Array.isArray(components) || components.length === 0) {
    return invalid([issue('MISSING_REQUIRED_INPUT', 'At least one grading component is required.', 'components')])
  }
  components.forEach((c, i) => issues.push(...validateComponent(c, i)))
  const weightValidation = validateWeightTotal(components.map((c) => c.weight))
  issues.push(...weightValidation.issues)
  return { valid: issues.length === 0, issues }
}

export function validateUnits(units: unknown): ValidationIssue[] {
  if (!isFiniteNumber(units) || units <= 0) {
    return [issue('INVALID_UNITS', 'Units must be a finite number greater than 0.', 'units')]
  }
  return []
}

export function validateTarget(target: unknown): ValidationIssue[] {
  if (!isFiniteNumber(target) || target < 0 || target > 100) {
    return [issue('INVALID_TARGET', 'Target grade must be a finite number between 0 and 100.', 'target')]
  }
  return []
}

export function withinEpsilon(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPSILON
}

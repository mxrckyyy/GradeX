import type { GradeComponent } from '../../types'
import { calculateComponentPercent } from './component'
import { validateSubjectComponents, validateTarget, issue } from './validation'
import type { ValidationIssue } from './types'
import { EPSILON, type CalcResult, type SubjectPrediction, type RequiredScoreResult } from './types'

export function calculateSubjectPrediction(components: GradeComponent[]): CalcResult<SubjectPrediction> {
  const validation = validateSubjectComponents(components)
  if (!validation.valid) {
    return { ok: false, reason: 'INVALID_INPUT', issues: validation.issues }
  }

  const componentResults = []
  for (const c of components) {
    const r = calculateComponentPercent(c)
    if (!r.ok) return { ok: false, reason: 'INVALID_INPUT', issues: r.issues }
    componentResults.push(r.value)
  }

  const totalWeight = componentResults.reduce((sum, c) => sum + c.weight, 0)
  let weightedDone = 0
  let weightDone = 0
  for (const c of componentResults) {
    if (c.percent !== null) {
      weightedDone += c.percent * c.weight
      weightDone += c.weight
    }
  }
  const remainingWeight = Math.max(totalWeight - weightDone, 0)

  if (weightDone <= 0) {
    return {
      ok: true,
      value: {
        current: null,
        pessimistic: null,
        realistic: null,
        optimistic: null,
        progress: 0,
        remainingWeight,
        weightDone,
        weightedDone,
        totalWeight,
        components: componentResults,
      },
    }
  }

  const current = weightedDone / weightDone
  const pessimistic = weightedDone / totalWeight
  const realistic = current
  const optimistic = (weightedDone + 100 * remainingWeight) / totalWeight
  const progress = (weightDone / totalWeight) * 100

  return {
    ok: true,
    value: {
      current,
      pessimistic,
      realistic,
      optimistic,
      progress,
      remainingWeight,
      weightDone,
      weightedDone,
      totalWeight,
      components: componentResults,
    },
  }
}

export function calculateRequiredScore(components: GradeComponent[], target: number): RequiredScoreResult {
  const issues: ValidationIssue[] = []
  issues.push(...validateTarget(target))
  const validation = validateSubjectComponents(components)
  issues.push(...validation.issues)
  if (issues.length > 0) {
    return { target, needed: null, secured: false, impossible: false, noRemainingWork: false, remainingWeight: 0, weightedDone: 0, totalWeight: 0, issues }
  }

  const prediction = calculateSubjectPrediction(components)
  if (!prediction.ok) {
    return { target, needed: null, secured: false, impossible: false, noRemainingWork: false, remainingWeight: 0, weightedDone: 0, totalWeight: 0, issues: prediction.issues }
  }

  const { weightedDone, remainingWeight, totalWeight, current } = prediction.value

  if (remainingWeight <= EPSILON) {
    const finalGrade = current ?? 0
    const secured = finalGrade >= target - EPSILON
    return { target, needed: null, secured, impossible: !secured, noRemainingWork: true, remainingWeight, weightedDone, totalWeight, issues: [] }
  }

  const needed = (target * totalWeight - weightedDone) / remainingWeight
  const secured = needed <= EPSILON
  const impossible = needed > 100 + EPSILON

  return { target, needed, secured, impossible, noRemainingWork: false, remainingWeight, weightedDone, totalWeight, issues: [] }
}


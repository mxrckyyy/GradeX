import type { GradeComponent } from '../../types'
import { applyDropLowest } from './dropLowest'
import { validateComponentWeight, validateDropCount, validateScoreEntry, issue } from './validation'
import type { ValidationIssue } from './types'
import type { ComponentPercentResult, CalcResult } from './types'

export function calculateComponentPercent(component: GradeComponent): CalcResult<ComponentPercentResult> {
  const issues: ValidationIssue[] = []
  if (!component || typeof component !== 'object') {
    return { ok: false, reason: 'INVALID_INPUT', issues: [issue('MISSING_REQUIRED_INPUT', 'Component is missing.')] }
  }

  issues.push(...validateComponentWeight(component.weight, 'weight'))
  issues.push(...validateDropCount(component.dropLowest, 'dropLowest'))
  if (!Array.isArray(component.scores)) {
    issues.push(issue('MISSING_REQUIRED_INPUT', 'Component scores must be an array.', 'scores'))
  } else {
    component.scores.forEach((s, i) => issues.push(...validateScoreEntry(s, `Score ${i + 1} (${s?.label ?? 'unlabeled'})`)))
  }

  if (issues.length > 0) {
    return { ok: false, reason: 'INVALID_INPUT', issues }
  }

  const drop = applyDropLowest(component.scores, component.dropLowest)
  if (drop.issues.length > 0) {
    return { ok: false, reason: 'INVALID_INPUT', issues: drop.issues }
  }

  // Only recorded valid scores participate (null excluded). Invalids would have been caught above.
  const recordedRetained = drop.retained.filter((s) => s.score !== null)
  const earned = recordedRetained.reduce((sum, s) => sum + (s.score as number), 0)
  const possible = recordedRetained.reduce((sum, s) => sum + s.maxScore, 0)

  const percent = recordedRetained.length > 0 && possible > 0 ? (earned / possible) * 100 : null

  return {
    ok: true,
    value: {
      componentId: component.id,
      name: component.name,
      weight: component.weight,
      percent,
      earned,
      possible,
      recordedCount: drop.recordedCount,
      droppedCount: drop.effectiveDropCount,
      droppedScoreIds: drop.dropped.map((s) => s.id),
      retainedScoreIds: recordedRetained.map((s) => s.id),
    },
  }
}


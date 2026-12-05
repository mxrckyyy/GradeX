import type { Score } from '../../types'
import { issue, validateDropCount, validateScoreEntry } from './validation'
import type { ValidationIssue } from './types'

export type DropLowestResult = {
  retained: Score[]
  dropped: Score[]
  recordedCount: number
  effectiveDropCount: number
  issues: ValidationIssue[]
}

export function applyDropLowest(scores: Score[], dropLowest: number | undefined): DropLowestResult {
  const issues: ValidationIssue[] = []
  issues.push(...validateDropCount(dropLowest, 'dropLowest'))

  // Validate score entries (we still need to know which are recorded/valid for drop logic)
  const recorded: Array<{ score: Score; originalIndex: number; ratio: number }> = []
  scores.forEach((s, originalIndex) => {
    const scoreIssues = validateScoreEntry(s, `Score ${originalIndex + 1}`)
    issues.push(...scoreIssues)
    if (s && s.score !== null && scoreIssues.length === 0) {
      // valid recorded score
      recorded.push({ score: s, originalIndex, ratio: s.score / s.maxScore })
    }
  })

  if (issues.length > 0) {
    // Return no-op but report issues (caller should treat as invalid)
    return { retained: [...scores], dropped: [], recordedCount: recorded.length, effectiveDropCount: 0, issues }
  }

  const requested = dropLowest ?? 0
  const maxDroppable = Math.max(0, recorded.length - 1) // always keep at least 1
  const effectiveDropCount = Math.min(requested, maxDroppable)

  if (effectiveDropCount === 0 || recorded.length === 0) {
    return { retained: [...scores], dropped: [], recordedCount: recorded.length, effectiveDropCount: 0, issues }
  }

  // Sort by ratio asc, then originalIndex asc (earlier entered dropped first among ties)
  const sorted = [...recorded].sort((a, b) => {
    if (a.ratio !== b.ratio) return a.ratio - b.ratio
    return a.originalIndex - b.originalIndex
  })

  const droppedIndices = new Set<number>()
  const dropped: Score[] = []
  for (let i = 0; i < effectiveDropCount; i++) {
    const item = sorted[i]
    droppedIndices.add(item.originalIndex)
    dropped.push(item.score)
  }

  // Preserve original order for retained output relative to source
  const retained = scores.filter((_, idx) => !droppedIndices.has(idx))
  return { retained, dropped, recordedCount: recorded.length, effectiveDropCount, issues }
}


import type { GradeComponent, Score } from '../../types'

/**
 * Returns a new components array with hypothetical score overrides applied.
 * Does NOT mutate the original components or scores.
 * Overrides are keyed by score id; null means "not recorded".
 * Scores not present in overrides are kept as-is.
 */
export function applyHypotheticalScores(
  components: GradeComponent[],
  overrides: Record<string, number | null>,
): GradeComponent[] {
  return components.map((c) => ({
    ...c,
    scores: c.scores.map((s): Score => {
      if (Object.prototype.hasOwnProperty.call(overrides, s.id)) {
        return { ...s, score: overrides[s.id] }
      }
      return { ...s }
    }),
  }))
}

/**
 * Adds a hypothetical score to a component (copy). Does not mutate original.
 * Useful for "what if I get X on the next quiz?" scenarios.
 */
export function addHypotheticalScore(
  components: GradeComponent[],
  componentId: string,
  score: Score,
): GradeComponent[] {
  return components.map((c) => {
    if (c.id !== componentId) return { ...c, scores: c.scores.map((s) => ({ ...s })) }
    return { ...c, scores: [...c.scores.map((s) => ({ ...s })), { ...score }] }
  })
}

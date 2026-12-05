import { describe, expect, it } from 'vitest'
import type { GradeComponent, Score } from '../../types'
import {
  validateWeightTotal,
  validateDropCount,
  validateScoreEntry,
  validateComponentWeight,
  applyDropLowest,
  calculateComponentPercent,
  calculateSubjectPrediction,
  calculateRequiredScore,
  calculateGwa,
  calculateGwaFromSubjects,
  applyHypotheticalScores,
  addHypotheticalScore,
  formatGrade,
  formatPercentWhole,
  formatWeight,
  formatRawScore,
} from './index'

const score = (id: string, label: string, value: number | null, max: number): Score => ({ id, label, score: value, maxScore: max })
const comp = (id: string, name: string, weight: number, scores: Score[], dropLowest?: number): GradeComponent => ({ id, name, weight, dropLowest, scores })

describe('weight validation', () => {
  it('accepts exactly 100%', () => {
    const r = validateWeightTotal([30, 30, 40])
    expect(r.valid).toBe(true)
    expect(r.total).toBe(100)
    expect(r.missing).toBe(0)
    expect(r.excessive).toBe(0)
  })

  it('accepts slightly below 100% within tolerance', () => {
    const r = validateWeightTotal([33.33, 33.33, 33.33]) // 99.99
    expect(r.valid).toBe(true)
    expect(r.total).toBeCloseTo(99.99, 5)
  })

  it('accepts slightly above 100% within tolerance', () => {
    const r = validateWeightTotal([50.005, 49.995])
    expect(r.valid).toBe(true)
  })

  it('rejects below tolerance', () => {
    const r = validateWeightTotal([30, 30, 30])
    expect(r.valid).toBe(false)
    expect(r.total).toBe(90)
    expect(r.missing).toBe(10)
    expect(r.excessive).toBe(0)
    expect(r.issues[0].code).toBe('INVALID_TOTAL_WEIGHT')
  })

  it('rejects above tolerance', () => {
    const r = validateWeightTotal([50, 50, 10])
    expect(r.valid).toBe(false)
    expect(r.excessive).toBe(10)
  })

  it('allows zero-weight component when total is valid', () => {
    const r = validateWeightTotal([0, 50, 50])
    expect(r.valid).toBe(true)
  })

  it('rejects negative weight component', () => {
    const issues = validateComponentWeight(-5)
    expect(issues[0].code).toBe('INVALID_COMPONENT_WEIGHT')
  })

  it('rejects NaN weight', () => {
    const issues = validateComponentWeight(NaN)
    expect(issues[0].code).toBe('INVALID_COMPONENT_WEIGHT')
  })

  it('rejects Infinity weight', () => {
    const issues = validateComponentWeight(Infinity)
    expect(issues[0].code).toBe('INVALID_COMPONENT_WEIGHT')
  })

  it('rejects empty component list', () => {
    const r = validateWeightTotal([])
    expect(r.valid).toBe(false)
    expect(r.issues[0].code).toBe('INVALID_TOTAL_WEIGHT')
  })
})

describe('score validation', () => {
  it('accepts normal positive score', () => {
    expect(validateScoreEntry(score('1', 'Q1', 8, 10))).toEqual([])
  })
  it('accepts recorded zero', () => {
    expect(validateScoreEntry(score('1', 'Q1', 0, 10))).toEqual([])
  })
  it('accepts missing score (null)', () => {
    expect(validateScoreEntry(score('1', 'Q1', null, 10))).toEqual([])
  })
  it('rejects score greater than maxScore', () => {
    expect(validateScoreEntry(score('1', 'Q1', 11, 10))[0].code).toBe('INVALID_SCORE')
  })
  it('rejects negative score', () => {
    expect(validateScoreEntry(score('1', 'Q1', -1, 10))[0].code).toBe('INVALID_SCORE')
  })
  it('rejects zero maxScore', () => {
    expect(validateScoreEntry(score('1', 'Q1', 0, 0))[0].code).toBe('INVALID_MAX_SCORE')
  })
  it('rejects negative maxScore', () => {
    expect(validateScoreEntry(score('1', 'Q1', 0, -10))[0].code).toBe('INVALID_MAX_SCORE')
  })
  it('rejects NaN score', () => {
    expect(validateScoreEntry(score('1', 'Q1', NaN, 10))[0].code).toBe('INVALID_SCORE')
  })
  it('rejects Infinity score', () => {
    expect(validateScoreEntry(score('1', 'Q1', Infinity, 10))[0].code).toBe('INVALID_SCORE')
  })
})

describe('drop-lowest', () => {
  it('drops none when dropLowest is 0/undefined', () => {
    const scores = [score('a', 'A', 8, 10), score('b', 'B', 9, 10)]
    const r = applyDropLowest(scores, undefined)
    expect(r.effectiveDropCount).toBe(0)
    expect(r.retained.map((s) => s.id)).toEqual(['a', 'b'])
  })

  it('drops one lowest score', () => {
    const scores = [score('a', 'A', 8, 10), score('b', 'B', 5, 10), score('c', 'C', 9, 10)]
    const r = applyDropLowest(scores, 1)
    expect(r.dropped.map((s) => s.id)).toEqual(['b'])
    expect(r.retained.map((s) => s.id)).toEqual(['a', 'c'])
  })

  it('drops multiple lowest scores', () => {
    const scores = [score('a', 'A', 2, 10), score('b', 'B', 9, 10), score('c', 'C', 1, 10), score('d', 'D', 8, 10)]
    const r = applyDropLowest(scores, 2)
    expect(r.dropped.map((s) => s.id)).toEqual(['c', 'a'])
    expect(r.retained.map((s) => s.id)).toEqual(['b', 'd'])
  })

  it('uses normalized ratios with different max scores', () => {
    // a: 9/10 = 0.9, b: 18/20 = 0.9, c: 4/5 = 0.8 (lowest)
    const scores = [score('a', 'A', 9, 10), score('b', 'B', 18, 20), score('c', 'C', 4, 5)]
    const r = applyDropLowest(scores, 1)
    expect(r.dropped.map((s) => s.id)).toEqual(['c'])
  })

  it('breaks tied ratios by dropping earliest-entered first', () => {
    // a and b tie at 0.5, a is earlier
    const scores = [score('a', 'A', 5, 10), score('b', 'B', 1, 2), score('c', 'C', 9, 10)]
    const r = applyDropLowest(scores, 1)
    expect(r.dropped.map((s) => s.id)).toEqual(['a'])
    expect(r.retained.map((s) => s.id)).toEqual(['b', 'c'])
  })

  it('keeps deterministic ordering for multiple tied drops', () => {
    const scores = [score('a', 'A', 1, 10), score('b', 'B', 1, 10), score('c', 'C', 1, 10), score('d', 'D', 10, 10)]
    const r = applyDropLowest(scores, 2)
    expect(r.dropped.map((s) => s.id)).toEqual(['a', 'b']) // earliest tied first
    expect(r.retained.map((s) => s.id)).toEqual(['c', 'd'])
  })

  it('excludes missing scores from drop candidates', () => {
    const scores = [score('a', 'A', null, 10), score('b', 'B', 2, 10), score('c', 'C', 9, 10)]
    const r = applyDropLowest(scores, 1)
    expect(r.dropped.map((s) => s.id)).toEqual(['b'])
    expect(r.retained.map((s) => s.id)).toEqual(['a', 'c']) // null stays (not dropped)
  })

  it('treats recorded zero as eligible lowest score', () => {
    const scores = [score('a', 'A', 0, 10), score('b', 'B', 8, 10)]
    const r = applyDropLowest(scores, 1)
    expect(r.dropped.map((s) => s.id)).toEqual(['a'])
  })

  it('keeps at least one score when only one recorded score exists', () => {
    const scores = [score('a', 'A', 7, 10)]
    const r = applyDropLowest(scores, 1)
    expect(r.effectiveDropCount).toBe(0)
    expect(r.retained.map((s) => s.id)).toEqual(['a'])
  })

  it('clamps drop count when requested exceeds eligible count', () => {
    const scores = [score('a', 'A', 1, 10), score('b', 'B', 2, 10)]
    const r = applyDropLowest(scores, 5)
    expect(r.effectiveDropCount).toBe(1) // keep at least 1
    expect(r.retained).toHaveLength(1)
  })

  it('rejects negative drop count', () => {
    const r = applyDropLowest([score('a', 'A', 1, 10)], -1)
    expect(r.issues[0].code).toBe('INVALID_DROP_COUNT')
  })

  it('rejects decimal drop count', () => {
    const r = applyDropLowest([score('a', 'A', 1, 10)], 1.5)
    expect(r.issues[0].code).toBe('INVALID_DROP_COUNT')
  })

  it('rejects NaN drop count', () => {
    const r = applyDropLowest([score('a', 'A', 1, 10)], NaN)
    expect(r.issues[0].code).toBe('INVALID_DROP_COUNT')
  })

  it('does not mutate source records', () => {
    const scores = [score('a', 'A', 1, 10), score('b', 'B', 9, 10)]
    const copy = JSON.parse(JSON.stringify(scores))
    applyDropLowest(scores, 1)
    expect(scores).toEqual(copy)
  })
})

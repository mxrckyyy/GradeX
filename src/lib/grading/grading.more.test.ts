import { describe, expect, it } from 'vitest'
import type { GradeComponent, Score } from '../../types'
import {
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

describe('component percent', () => {
  it('calculates earned/possible (not average of percentages)', () => {
    const c = comp('c1', 'Quizzes', 30, [score('1', 'Q1', 8, 10), score('2', 'Q2', 0, 10), score('3', 'Q3', 9, 10), score('4', 'Q4', null, 10)])
    const r = calculateComponentPercent(c)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.percent).toBeCloseTo((17 / 30) * 100, 10)
    expect(r.value.earned).toBe(17)
    expect(r.value.possible).toBe(30)
    expect(r.value.recordedCount).toBe(3)
  })

  it('returns null percent when no valid recorded scores', () => {
    const c = comp('c1', 'Quizzes', 30, [score('1', 'Q1', null, 10)])
    const r = calculateComponentPercent(c)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.percent).toBeNull()
  })

  it('applies drop-lowest before computing percent', () => {
    const c = comp('c1', 'Quizzes', 30, [score('1', 'Q1', 5, 10), score('2', 'Q2', 9, 10), score('3', 'Q3', 8, 10)], 1)
    const r = calculateComponentPercent(c)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.percent).toBeCloseTo((17 / 20) * 100, 10)
    expect(r.value.droppedScoreIds).toEqual(['1'])
  })

  it('rejects invalid score entry', () => {
    const c = comp('c1', 'Quizzes', 30, [score('1', 'Q1', 11, 10)])
    const r = calculateComponentPercent(c)
    expect(r.ok).toBe(false)
  })

  it('handles mixed max scores', () => {
    const c = comp('c1', 'Mixed', 100, [score('1', 'A', 18, 20), score('2', 'B', 45, 50)])
    const r = calculateComponentPercent(c)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.percent).toBeCloseTo((63 / 70) * 100, 10)
  })
})

describe('subject prediction', () => {
  it('calculates weighted current/predictions with partial completion', () => {
    const components = [
      comp('q', 'Quizzes', 30, [score('q1', 'Q1', 18, 20), score('q2', 'Q2', 15, 20), score('q3', 'Q3', null, 20)], 1),
      comp('m', 'Midterm', 30, [score('m1', 'Midterm', 84, 100)]),
      comp('f', 'Final', 40, [score('f1', 'Final', null, 100)]),
    ]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    // quizzes: drop q2 (15/20=0.75) keep q1 (0.9) => 18/20 = 90%
    // midterm: 84%
    // weightedDone = 90*30 + 84*30 = 2700 + 2520 = 5220
    // weightDone = 60
    expect(r.value.current).toBeCloseTo(87, 10)
    expect(r.value.pessimistic).toBeCloseTo(52.2, 10)
    expect(r.value.realistic).toBeCloseTo(87, 10)
    expect(r.value.optimistic).toBeCloseTo(92.2, 10)
    expect(r.value.progress).toBeCloseTo(60, 10)
    expect(r.value.remainingWeight).toBe(40)
  })

  it('returns null predictions when no work completed', () => {
    const components = [
      comp('q', 'Quizzes', 50, [score('q1', 'Q1', null, 10)]),
      comp('f', 'Final', 50, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.current).toBeNull()
    expect(r.value.pessimistic).toBeNull()
    expect(r.value.realistic).toBeNull()
    expect(r.value.optimistic).toBeNull()
    expect(r.value.progress).toBe(0)
    expect(r.value.remainingWeight).toBe(100)
  })

  it('handles all work completed', () => {
    const components = [comp('q', 'Quizzes', 100, [score('q1', 'Q1', 90, 100)])]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.current).toBe(90)
    expect(r.value.pessimistic).toBe(90)
    expect(r.value.optimistic).toBe(90)
    expect(r.value.remainingWeight).toBe(0)
    expect(r.value.progress).toBe(100)
  })

  it('does not treat ungraded component as zero', () => {
    const components = [
      comp('q', 'Quizzes', 50, [score('q1', 'Q1', 100, 100)]),
      comp('f', 'Final', 50, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.current).toBe(100) // not 50
    expect(r.value.pessimistic).toBe(50)
  })

  it('rejects invalid total weight', () => {
    const components = [comp('q', 'Quizzes', 30, [score('q1', 'Q1', 10, 10)])]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(false)
  })

  it('accepts zero-weight component when total is valid', () => {
    const components = [
      comp('q', 'Quizzes', 100, [score('q1', 'Q1', 80, 100)]),
      comp('bonus', 'Bonus', 0, [score('b1', 'B', 10, 10)]),
    ]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.current).toBe(80)
  })

  it('keeps full precision internally', () => {
    const components = [
      comp('a', 'A', 33.33, [score('1', 'A', 1, 3)]),
      comp('b', 'B', 33.33, [score('2', 'B', 1, 3)]),
      comp('c', 'C', 33.34, [score('3', 'C', 1, 3)]),
    ]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    // all 33.333...%
    expect(r.value.current).toBeCloseTo((1 / 3) * 100, 10)
  })
})

describe('required score', () => {
  it('calculates needed score for target', () => {
    const components = [
      comp('q', 'Quizzes', 30, [score('q1', 'Q1', 18, 20)]), // 90% * 30 = 2700
      comp('f', 'Final', 70, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateRequiredScore(components, 90)
    // needed = (90*100 - 2700) / 70 = (9000-2700)/70 = 90
    expect(r.needed).toBeCloseTo(90, 10)
    expect(r.secured).toBe(false)
    expect(r.impossible).toBe(false)
  })

  it('marks target already secured', () => {
    const components = [
      comp('q', 'Quizzes', 50, [score('q1', 'Q1', 100, 100)]),
      comp('f', 'Final', 50, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateRequiredScore(components, 40)
    // needed = (40*100 - 5000) / 50 = (4000-5000)/50 = -20
    expect(r.needed).toBeCloseTo(-20, 10)
    expect(r.secured).toBe(true)
    expect(r.impossible).toBe(false)
  })

  it('marks target impossible', () => {
    const components = [
      comp('q', 'Quizzes', 50, [score('q1', 'Q1', 50, 100)]),
      comp('f', 'Final', 50, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateRequiredScore(components, 90)
    // needed = (90*100 - 2500) / 50 = (9000-2500)/50 = 130
    expect(r.needed).toBeCloseTo(130, 10)
    expect(r.impossible).toBe(true)
  })

  it('handles exact boundary', () => {
    const components = [
      comp('q', 'Quizzes', 50, [score('q1', 'Q1', 80, 100)]),
      comp('f', 'Final', 50, [score('f1', 'F', null, 100)]),
    ]
    const r = calculateRequiredScore(components, 90)
    // needed = (9000 - 4000)/50 = 100
    expect(r.needed).toBeCloseTo(100, 10)
    expect(r.impossible).toBe(false)
    expect(r.secured).toBe(false)
  })

  it('handles no remaining work (secured)', () => {
    const components = [comp('q', 'Quizzes', 100, [score('q1', 'Q1', 95, 100)])]
    const r = calculateRequiredScore(components, 90)
    expect(r.noRemainingWork).toBe(true)
    expect(r.needed).toBeNull()
    expect(r.secured).toBe(true)
  })

  it('handles no remaining work (not secured)', () => {
    const components = [comp('q', 'Quizzes', 100, [score('q1', 'Q1', 80, 100)])]
    const r = calculateRequiredScore(components, 90)
    expect(r.noRemainingWork).toBe(true)
    expect(r.needed).toBeNull()
    expect(r.secured).toBe(false)
    expect(r.impossible).toBe(true)
  })

  it('rejects invalid target', () => {
    const components = [comp('q', 'Quizzes', 100, [score('q1', 'Q1', 80, 100)])]
    const r = calculateRequiredScore(components, 101)
    expect(r.issues.some((i) => i.code === 'INVALID_TARGET')).toBe(true)
  })
})

describe('GWA', () => {
  it('calculates unit-weighted GWA', () => {
    const r = calculateGwa([
      { id: 'a', units: 3, currentGrade: 90 },
      { id: 'b', units: 3, currentGrade: 80 },
      { id: 'c', units: 2, currentGrade: 100 },
    ])
    expect(r.gwa).toBeCloseTo((90 * 3 + 80 * 3 + 100 * 2) / 8, 10)
    expect(r.totalUnits).toBe(8)
  })

  it('excludes excludeFromGWA subjects', () => {
    const r = calculateGwa([
      { id: 'a', units: 3, currentGrade: 90 },
      { id: 'pe', units: 2, currentGrade: 70, excludeFromGWA: true },
    ])
    expect(r.gwa).toBe(90)
    expect(r.excludedSubjectIds).toContain('pe')
  })

  it('excludes ungraded subjects', () => {
    const r = calculateGwa([
      { id: 'a', units: 3, currentGrade: 90 },
      { id: 'b', units: 3, currentGrade: null },
    ])
    expect(r.gwa).toBe(90)
  })

  it('returns null when no eligible subjects', () => {
    const r = calculateGwa([{ id: 'b', units: 3, currentGrade: null }])
    expect(r.gwa).toBeNull()
  })

  it('handles invalid units safely', () => {
    const r = calculateGwa([{ id: 'a', units: 0, currentGrade: 90 }])
    expect(r.gwa).toBeNull()
    expect(r.issues.some((i) => i.code === 'INVALID_UNITS')).toBe(true)
  })

  it('calculates from full subjects', () => {
    const r = calculateGwaFromSubjects([
      { id: 'a', units: 3, components: [comp('c', 'C', 100, [score('1', 'A', 90, 100)])] },
      { id: 'b', units: 3, excludeFromGWA: true, components: [comp('c', 'C', 100, [score('1', 'A', 70, 100)])] },
    ])
    expect(r.gwa).toBe(90)
  })
})

describe('what-if isolation', () => {
  it('does not mutate source components when applying overrides', () => {
    const components = [comp('q', 'Quizzes', 100, [score('1', 'Q1', null, 100)])]
    const original = JSON.parse(JSON.stringify(components))
    const hypothetical = applyHypotheticalScores(components, { '1': 95 })
    const real = calculateSubjectPrediction(components)
    const hyp = calculateSubjectPrediction(hypothetical)
    expect(components).toEqual(original)
    expect(real.ok && real.value.current).toBeNull()
    expect(hyp.ok && hyp.value.current).toBe(95)
  })

  it('adds hypothetical score without mutating source', () => {
    const components = [comp('q', 'Quizzes', 100, [score('1', 'Q1', 80, 100)])]
    const original = JSON.parse(JSON.stringify(components))
    const next = addHypotheticalScore(components, 'q', score('2', 'Q2', 100, 100))
    expect(components).toEqual(original)
    expect(components[0].scores).toHaveLength(1)
    expect(next[0].scores).toHaveLength(2)
  })

  it('repeated identical scenarios return identical results', () => {
    const components = [comp('q', 'Quizzes', 50, [score('1', 'Q1', 80, 100)]), comp('f', 'Final', 50, [score('2', 'F', null, 100)])]
    const hyp = applyHypotheticalScores(components, { '2': 90 })
    const a = calculateSubjectPrediction(hyp)
    const b = calculateSubjectPrediction(hyp)
    expect(a).toEqual(b)
  })
})

describe('formatting', () => {
  it('formats grades to 2 decimals', () => {
    expect(formatGrade(87)).toBe('87.00')
    expect(formatGrade(93.256)).toBe('93.26')
    expect(formatGrade(null)).toBe('—')
  })
  it('formats whole percentages', () => {
    expect(formatPercentWhole(60)).toBe('60')
    expect(formatPercentWhole(59.6)).toBe('60')
  })
  it('formats weights', () => {
    expect(formatWeight(30)).toBe('30')
    expect(formatWeight(33.33)).toBe('33.33')
  })
  it('preserves raw score values', () => {
    expect(formatRawScore(0)).toBe('0')
    expect(formatRawScore(18.5)).toBe('18.5')
    expect(formatRawScore(null)).toBe('Not recorded')
  })
  it('keeps internal precision separate from display', () => {
    const components = [comp('a', 'A', 100, [score('1', 'A', 1, 3)])]
    const r = calculateSubjectPrediction(components)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.current).toBe((1 / 3) * 100) // full precision
    expect(formatGrade(r.value.current)).toBe('33.33') // display only
  })
})

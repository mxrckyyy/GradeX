import { describe, expect, it } from 'vitest'
import type { Subject } from '../../types'
import { getSubjectMetrics, getOverallGwa, getRecentActivities, countSubjectsWithGrades } from './subjectMetrics'
import { applyHypotheticalScores, calculateSubjectPrediction } from '../grading'

const makeSubject = (overrides: Partial<Subject>): Subject => ({
  id: 's1',
  name: 'Math',
  units: 3,
  components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 'sc1', label: 'Q1', score: 80, maxScore: 100 }] }],
  ...overrides,
})

describe('subjectMetrics / dashboard data', () => {
  it('returns metrics for graded subject', () => {
    const m = getSubjectMetrics(makeSubject({}))
    expect(m.prediction?.current).toBe(80)
    expect(m.recordedScoreCount).toBe(1)
    expect(m.missingScoreCount).toBe(0)
  })

  it('handles no recorded scores as unavailable current grade (not zero)', () => {
    const m = getSubjectMetrics(makeSubject({ components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 'sc1', label: 'Q1', score: null, maxScore: 100 }] }] }))
    expect(m.prediction?.current).toBeNull()
    expect(m.missingScoreCount).toBe(1)
  })

  it('handles invalid config', () => {
    const m = getSubjectMetrics(makeSubject({ components: [{ id: 'c1', name: 'Quiz', weight: 50, scores: [] }] }))
    expect(m.invalid).toBe(true)
    expect(m.prediction).toBeNull()
  })

  it('computes GWA as unit-weighted and excludes ineligible subjects', () => {
    const subjects: Subject[] = [
      makeSubject({ id: 'a', units: 3, components: [{ id: 'c1', name: 'Q', weight: 100, scores: [{ id: '1', label: 'Q1', score: 90, maxScore: 100 }] }] }),
      makeSubject({ id: 'b', units: 1, components: [{ id: 'c1', name: 'Q', weight: 100, scores: [{ id: '1', label: 'Q1', score: 80, maxScore: 100 }] }] }),
      makeSubject({ id: 'c', units: 3, excludeFromGWA: true, components: [{ id: 'c1', name: 'Q', weight: 100, scores: [{ id: '1', label: 'Q1', score: 70, maxScore: 100 }] }] }),
      makeSubject({ id: 'd', units: 3, components: [{ id: 'c1', name: 'Q', weight: 100, scores: [{ id: '1', label: 'Q1', score: null, maxScore: 100 }] }] }),
    ]
    const gwa = getOverallGwa(subjects)
    expect(gwa.gwa).toBeCloseTo((90 * 3 + 80 * 1) / 4, 10)
    expect(gwa.includedSubjects.map((s) => s.id)).toEqual(['a', 'b'])
  })

  it('returns null GWA when no eligible subjects', () => {
    const gwa = getOverallGwa([makeSubject({ excludeFromGWA: true })])
    expect(gwa.gwa).toBeNull()
  })

  it('builds recent activities from real recorded scores only', () => {
    const subjects: Subject[] = [
      makeSubject({ id: 'a', name: 'Math', components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [
        { id: '1', label: 'Q1', score: 10, maxScore: 10, date: '2026-01-01' },
        { id: '2', label: 'Q2', score: null, maxScore: 10, date: '2026-02-01' },
      ] }] }),
    ]
    const recent = getRecentActivities(subjects)
    expect(recent).toHaveLength(2)
    expect(recent[0].label).toBe('Q2') // newer date first
    expect(recent[1].score).toBe(10)
  })

  it('counts subjects with grades', () => {
    const metrics = [
      getSubjectMetrics(makeSubject({ id: 'a' })),
      getSubjectMetrics(makeSubject({ id: 'b', components: [{ id: 'c1', name: 'Q', weight: 100, scores: [{ id: '1', label: 'Q1', score: null, maxScore: 100 }] }] })),
    ]
    expect(countSubjectsWithGrades(metrics)).toBe(1)
  })

  it('simulator hypothetical changes do not mutate real subject', () => {
    const real = makeSubject({ components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 'sc1', label: 'Q1', score: 80, maxScore: 100 }] }] })
    const copy = JSON.parse(JSON.stringify(real))
    const hypothetical = applyHypotheticalScores(real.components, { sc1: 100 })
    const realPred = calculateSubjectPrediction(real.components)
    const hypoPred = calculateSubjectPrediction(hypothetical)
    expect(real).toEqual(copy)
    expect(realPred.ok && realPred.value.current).toBe(80)
    expect(hypoPred.ok && hypoPred.value.current).toBe(100)
  })
})

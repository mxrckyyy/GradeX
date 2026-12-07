import { describe, expect, it } from 'vitest'
import { calculateClassStanding, calculateOverallSubjectGrade, calculatePeriodGrade, createDefaultGradingPeriods, createEmptyPeriodV2Structure } from './periods'
import type { GradingPeriod } from '../../types'

function makePeriod(overrides: Partial<GradingPeriod> = {}): GradingPeriod {
  return {
    id: 'prelim',
    label: 'Prelim',
    classStandingCategories: [
      { id: 'q', name: 'Quizzes', weight: 40, scores: [{ id: 'q1', label: 'Q1', score: 80, maxScore: 100 }] },
      { id: 'lab', name: 'Lab', weight: 30, scores: [{ id: 'l1', label: 'L1', score: 90, maxScore: 100 }] },
      { id: 'att', name: 'Attendance', weight: 10, scores: [{ id: 'a1', label: 'A1', score: 100, maxScore: 100 }] },
      { id: 'proj', name: 'Project', weight: 20, scores: [{ id: 'p1', label: 'P1', score: 70, maxScore: 100 }] },
    ],
    majorExam: { id: 'exam', label: 'Prelim Exam', score: 85, maxScore: 100 },
    ...overrides,
  }
}

describe('period grading (Stage 10)', () => {
  it('calculates class standing as weighted category percentages', () => {
    const r = calculateClassStanding(makePeriod().classStandingCategories)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.value).toBeCloseTo(83, 8)
  })

  it('calculates period grade as 60/40 class standing + major exam', () => {
    const r = calculatePeriodGrade(makePeriod())
    expect(r.issues).toHaveLength(0)
    expect(r.classStanding).toBeCloseTo(83, 8)
    expect(r.majorExamPercent).toBeCloseTo(85, 8)
    expect(r.periodGrade).toBeCloseTo(83.8, 8)
  })

  it('returns null period grade when major exam is missing', () => {
    const r = calculatePeriodGrade(makePeriod({ majorExam: { id: 'exam', label: 'Prelim Exam', score: null, maxScore: 100 } }))
    expect(r.periodGrade).toBeNull()
    expect(r.classStanding).toBeCloseTo(83, 8)
  })

  it('overall is unavailable until all three periods have valid grades', () => {
    const prelim = makePeriod({ id: 'prelim', label: 'Prelim' })
    const midterm = makePeriod({ id: 'midterm', label: 'Midterm', majorExam: { id: 'e2', label: 'Midterm Exam', score: null, maxScore: 100 } })
    const final = makePeriod({ id: 'final', label: 'Final', majorExam: { id: 'e3', label: 'Final Exam', score: 95, maxScore: 100 } })
    const r = calculateOverallSubjectGrade([prelim, midterm, final])
    expect(r.overall).toBeNull()
  })

  it('calculates overall as 20/30/50 when all periods are complete', () => {
    const prelim = makePeriod({ id: 'prelim', label: 'Prelim' })
    const midterm = makePeriod({ id: 'midterm', label: 'Midterm', majorExam: { id: 'e2', label: 'Midterm Exam', score: 90, maxScore: 100 } })
    const final = makePeriod({ id: 'final', label: 'Final', majorExam: { id: 'e3', label: 'Final Exam', score: 95, maxScore: 100 } })
    const r = calculateOverallSubjectGrade([prelim, midterm, final])
    expect(r.overall).toBeCloseTo(86.4, 8)
  })

  it('creates empty period-v2 structure with no default categories', () => {
    const periods = createDefaultGradingPeriods()
    expect(periods.map(p => p.id)).toEqual(['prelim', 'midterm', 'final'])
    expect(periods[0].classStandingCategories).toHaveLength(0)
    expect(createEmptyPeriodV2Structure()).toHaveLength(3)
  })
})

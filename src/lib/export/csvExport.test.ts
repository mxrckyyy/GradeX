import { describe, expect, it } from 'vitest'
import { buildSubjectCsvRows, getCsvFilename, serializeSubjectsCsv } from './csvExport'
import type { Subject } from '../../types'

const settings = { gradingScale: 'percentage' as const, passingMark: 75, targetGrade: 90 }

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: 'sub-1', name: 'Math', units: 3, excludeFromGWA: false, gradingModel: 'legacy-v1',
    components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 's1', label: 'Q1', score: 18, maxScore: 20 }, { id: 's2', label: 'Q2', score: null, maxScore: 20 }] }],
    ...overrides,
  }
}

describe('csv export', () => {
  it('builds rows with calculated grade and does not treat missing as zero', () => {
    const rows = buildSubjectCsvRows([makeSubject()], settings)
    expect(rows[0].currentGradePercent).toBe('90.00')
    expect(rows[0].missingScores).toBe(1)
    expect(rows[0].recordedScores).toBe(1)
    expect(rows[0].gradeStatus).toBe('Passing')
  })

  it('marks no-grade-yet subjects without exporting zero', () => {
    const rows = buildSubjectCsvRows([makeSubject({ components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [] }] })], settings)
    expect(rows[0].currentGradePercent).toBe('')
    expect(rows[0].gradeStatus).toBe('No grade yet')
  })

  it('includes GWA summary and period columns for period-v2', () => {
    const periodSubject: Subject = {
      id: 'p1', name: 'PeriodSub', units: 3, gradingModel: 'period-v2', components: [], gradingPeriods: [
        { id: 'prelim', label: 'Prelim', classStandingCategories: [{ id:'c', name:'Quiz', weight:100, scores:[{id:'s',label:'Q1',score:80,maxScore:100}]}], majorExam: { id:'e1', label:'Prelim Exam', score:90, maxScore:100 } },
        { id: 'midterm', label: 'Midterm', classStandingCategories: [{ id:'c2', name:'Quiz', weight:100, scores:[{id:'s2',label:'Q1',score:80,maxScore:100}]}], majorExam: { id:'e2', label:'Midterm Exam', score:90, maxScore:100 } },
        { id: 'final', label: 'Final', classStandingCategories: [{ id:'c3', name:'Quiz', weight:100, scores:[{id:'s3',label:'Q1',score:80,maxScore:100}]}], majorExam: { id:'e3', label:'Final Exam', score:90, maxScore:100 } },
      ]
    }
    const csv = serializeSubjectsCsv([periodSubject], settings, '2026-12-07T00:00:00.000Z')
    expect(csv).toContain('Grading Model')
    expect(csv).toContain('period-v2')
    expect(csv).toContain('Prelim Grade (%)')
    expect(csv).toContain('84.00') // period grade 80*0.6 + 90*0.4
  })

  it('escapes and neutralizes formulas', () => {
    const csv = serializeSubjectsCsv([makeSubject({ name: '=SUM(A1:A2)' })], settings, '2026-12-07T00:00:00.000Z')
    expect(csv).toContain("'=SUM(A1:A2)")
  })

  it('includes summary metadata and empty-state row', () => {
    const csv = serializeSubjectsCsv([], settings, '2026-12-07T00:00:00.000Z')
    expect(csv).toContain('# Gradex Academic Export')
    expect(csv).toContain('No subjects yet')
  })

  it('builds safe timestamped filename', () => {
    expect(getCsvFilename('2026-12-07T10:11:12.000Z')).toMatch(/^gradex-academic-export-\d{4}-\d{2}-\d{2}-\d{6}\.csv$/)
  })
})

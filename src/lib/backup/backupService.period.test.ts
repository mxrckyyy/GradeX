import { describe, expect, it } from 'vitest'
import { validateBackupPayload } from './backupService'

describe('backup v2 period support', () => {
  it('accepts a v2 backup containing a period-v2 subject and preserves null scores', () => {
    const payload = {
      app: 'Gradex',
      backupVersion: 2,
      schemaVersion: 2,
      exportedAt: '2026-01-01T00:00:00.000Z',
      data: {
        subjects: [{
          id: 's1', name: 'Math', units: 3, gradingModel: 'period-v2', components: [], createdAt: 't1', updatedAt: 't2',
          gradingPeriods: [
            { id: 'prelim', label: 'Prelim', classStandingCategories: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 'sc1', label: 'Q1', score: null, maxScore: 10 }] }], majorExam: { id: 'e1', label: 'Prelim Exam', score: 0, maxScore: 100 } },
            { id: 'midterm', label: 'Midterm', classStandingCategories: [{ id: 'c2', name: 'Quiz', weight: 100, scores: [] }], majorExam: { id: 'e2', label: 'Midterm Exam', score: null, maxScore: 100 } },
            { id: 'final', label: 'Final', classStandingCategories: [{ id: 'c3', name: 'Quiz', weight: 100, scores: [] }], majorExam: { id: 'e3', label: 'Final Exam', score: null, maxScore: 100 } },
          ]
        }],
        templates: [],
        settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 90 }
      }
    }
    const result = validateBackupPayload(payload)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const s: any = result.backup.data.subjects[0]
    expect(s.gradingModel).toBe('period-v2')
    expect(s.gradingPeriods[0].classStandingCategories[0].scores[0].score).toBeNull()
    expect(s.gradingPeriods[0].majorExam.score).toBe(0)
  })

  it('accepts a v1 legacy backup and normalizes subject as legacy-v1', () => {
    const payload = {
      app: 'Gradex',
      backupVersion: 1,
      schemaVersion: 1,
      exportedAt: '2026-01-01T00:00:00.000Z',
      data: {
        subjects: [{ id: 's1', name: 'Math', units: 3, components: [{ id:'c1', name:'Quiz', weight:100, scores:[{id:'sc1',label:'Q1',score:null,maxScore:10}]}] }],
        templates: [],
        settings: { gradingScale: 'percentage', passingMark: 75, targetGrade: 90 }
      }
    }
    const result = validateBackupPayload(payload)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect((result.backup.data.subjects[0] as any).gradingModel).toBe('legacy-v1')
  })
})

import { describe, expect, it } from 'vitest'
import { calculateOverallSubjectGrade, calculatePeriodGrade } from './periods'
import type { GradingPeriod } from '../../types'

const base = (overrides: Partial<GradingPeriod>): GradingPeriod => ({
  id: 'prelim', label: 'Prelim',
  classStandingCategories: [{ id:'c1', name:'Quiz', weight:100, scores:[{id:'s1',label:'Q1',score:0,maxScore:10}] }],
  majorExam: { id:'e1', label:'Exam', score:100, maxScore:100 },
  ...overrides,
})

describe('period edge cases', () => {
  it('treats recorded zero as zero, not missing', () => {
    const r = calculatePeriodGrade(base({}))
    expect(r.classStanding).toBe(0)
    expect(r.periodGrade).toBe(40) // 0*0.6 + 100*0.4
  })

  it('returns unavailable overall when one period is incomplete', () => {
    const prelim = base({ id:'prelim', label:'Prelim' })
    const midterm = base({ id:'midterm', label:'Midterm', majorExam: { id:'e2', label:'Exam', score:null, maxScore:100 } })
    const final = base({ id:'final', label:'Final' })
    const overall = calculateOverallSubjectGrade([prelim, midterm, final])
    expect(overall.overall).toBeNull()
  })

  it('rejects invalid category weight totals', () => {
    const r = calculatePeriodGrade(base({ classStandingCategories: [{ id:'c1', name:'Quiz', weight:90, scores:[{id:'s1',label:'Q1',score:10,maxScore:10}] }] }))
    expect(r.periodGrade).toBeNull()
    expect(r.issues.length).toBeGreaterThan(0)
  })

  it('computes exact 20/30/50 weighting when all periods valid', () => {
    const prelim = base({ id:'prelim', label:'Prelim', classStandingCategories:[{id:'c1',name:'Quiz',weight:100,scores:[{id:'s1',label:'Q1',score:100,maxScore:100}]}], majorExam:{id:'e1',label:'Exam',score:100,maxScore:100} })
    const midterm = base({ id:'midterm', label:'Midterm', classStandingCategories:[{id:'c2',name:'Quiz',weight:100,scores:[{id:'s2',label:'Q1',score:80,maxScore:100}]}], majorExam:{id:'e2',label:'Exam',score:80,maxScore:100} })
    const final = base({ id:'final', label:'Final', classStandingCategories:[{id:'c3',name:'Quiz',weight:100,scores:[{id:'s3',label:'Q1',score:60,maxScore:100}]}], majorExam:{id:'e3',label:'Exam',score:60,maxScore:100} })
    const overall = calculateOverallSubjectGrade([prelim, midterm, final])
    expect(overall.overall).toBeCloseTo(74, 8) // 100*0.2 + 80*0.3 + 60*0.5
  })
})

import { describe, expect, it } from 'vitest'
import { calculateOverallSubjectGrade, calculateSubjectPrediction } from './index'
import type { Subject } from '../../types'

describe('simulator non-persistence (logic)', () => {
  it('hypothetical legacy edits do not mutate saved subject', () => {
    const original: Subject = { id:'s1', name:'Math', units:3, gradingModel:'legacy-v1', components:[{id:'c1',name:'Quiz',weight:100,scores:[{id:'sc1',label:'Q1',score:null,maxScore:10}]}] }
    const simulated: Subject = { ...original, components: original.components.map(c => ({...c, scores: c.scores.map(s => ({...s, score: 10}))})) }
    const real = calculateSubjectPrediction(original.components)
    const sim = calculateSubjectPrediction(simulated.components)
    expect(original.components[0].scores[0].score).toBeNull()
    expect(real.ok && real.value.current).toBeNull()
    expect(sim.ok && sim.value.current).toBe(100)
  })

  it('hypothetical period-v2 edits do not mutate saved periods', () => {
    const periods = [{ id:'prelim' as const, label:'Prelim', classStandingCategories:[{id:'c1',name:'Quiz',weight:100,scores:[{id:'s1',label:'Q1',score:null,maxScore:10}]}], majorExam:{id:'e1',label:'Exam',score:null,maxScore:100} }, { id:'midterm' as const, label:'Midterm', classStandingCategories:[{id:'c2',name:'Quiz',weight:100,scores:[{id:'s2',label:'Q1',score:10,maxScore:10}]}], majorExam:{id:'e2',label:'Exam',score:100,maxScore:100} }, { id:'final' as const, label:'Final', classStandingCategories:[{id:'c3',name:'Quiz',weight:100,scores:[{id:'s3',label:'Q1',score:10,maxScore:10}]}], majorExam:{id:'e3',label:'Exam',score:100,maxScore:100} }]
    const simulated = periods.map(p => p.id === 'prelim' ? ({...p, classStandingCategories:p.classStandingCategories.map(c=>({...c, scores:c.scores.map(s=>({...s, score:10}))})), majorExam:{...p.majorExam, score:100}}) : p)
    const before = calculateOverallSubjectGrade(periods as any)
    const after = calculateOverallSubjectGrade(simulated as any)
    expect(periods[0].classStandingCategories[0].scores[0].score).toBeNull()
    expect(periods[0].majorExam.score).toBeNull()
    expect(before.overall).toBeNull()
    expect(after.overall).toBe(100)
  })
})

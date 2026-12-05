import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { openDatabase, closeDatabase, resetDatabaseForTests } from '../../db/client'
import { DB_NAME } from '../../db/schema'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { createSubject, updateSubject, deleteSubject, saveScore, deleteScore, validatePersistedSubject } from './subjectService'
import { applyDropLowest, calculateComponentPercent, calculateSubjectPrediction } from '../grading'
import type { Subject } from '../../types'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error(`deleteDatabase blocked for ${name}`))
  })
}

const baseComponents = () => ([
  { id: 'c-q', name: 'Quizzes', weight: 30, dropLowest: 1, scores: [] },
  { id: 'c-m', name: 'Midterm', weight: 30, scores: [] },
  { id: 'c-f', name: 'Final', weight: 40, scores: [] },
])

beforeEach(async () => {
  resetDatabaseForTests()
  await deleteDb(DB_NAME)
  await openDatabase()
})
afterEach(async () => {
  await closeDatabase()
  resetDatabaseForTests()
})

describe('subject persistence/service', () => {
  it('creates, reads, updates, and deletes a subject', async () => {
    const created = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: baseComponents() })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.value.id).toBeTruthy()
    expect(created.value.createdAt).toBeTruthy()

    const loaded = await subjectsRepo.get(created.value.id)
    expect(loaded?.name).toBe('Math')

    const updated = await updateSubject(created.value, { name: 'Math 101', units: 4, excludeFromGWA: true, components: created.value.components })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return
    expect(updated.value.id).toBe(created.value.id)
    expect(updated.value.createdAt).toBe(created.value.createdAt)
    expect(updated.value.name).toBe('Math 101')

    await deleteSubject(created.value.id)
    expect(await subjectsRepo.get(created.value.id)).toBeUndefined()
  })

  it('persists across reopen (refresh simulation)', async () => {
    const created = await createSubject({ name: 'Physics', units: 3, excludeFromGWA: false, components: baseComponents() })
    if (!created.ok) throw new Error('create failed')
    await closeDatabase()
    resetDatabaseForTests()
    await openDatabase()
    const list = await subjectsRepo.list()
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Physics')
  })

  it('empty database returns empty list', async () => {
    expect(await subjectsRepo.list()).toEqual([])
  })

  it('blocks invalid total weight below 100%', async () => {
    const r = await createSubject({ name: 'Bad', units: 3, excludeFromGWA: false, components: [{ id: 'c1', name: 'Quiz', weight: 80, scores: [] }] })
    expect(r.ok).toBe(false)
  })

  it('blocks invalid total weight above 100%', async () => {
    const r = await createSubject({ name: 'Bad', units: 3, excludeFromGWA: false, components: [
      { id: 'c1', name: 'Quiz', weight: 60, scores: [] },
      { id: 'c2', name: 'Exam', weight: 60, scores: [] },
    ] })
    expect(r.ok).toBe(false)
  })

  it('accepts total within tolerance and allows zero-weight component', async () => {
    const r = await createSubject({ name: 'Ok', units: 3, excludeFromGWA: false, components: [
      { id: 'c1', name: 'Quiz', weight: 100, scores: [] },
      { id: 'c2', name: 'Bonus', weight: 0, scores: [] },
    ] })
    expect(r.ok).toBe(true)
  })
})

describe('score persistence/service', () => {
  it('saves positive, zero, and missing (null) scores; preserves null-vs-zero', async () => {
    const created = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: [{ id: 'c1', name: 'Quizzes', weight: 100, scores: [] }] })
    if (!created.ok) throw new Error('create failed')
    let subject = created.value
    const r1 = await saveScore(subject, 'c1', { label: 'Q1', score: 18, maxScore: 20 })
    if (!r1.ok) throw new Error('save failed')
    subject = r1.value
    const r2 = await saveScore(subject, 'c1', { label: 'Q2', score: 0, maxScore: 20 })
    if (!r2.ok) throw new Error('save failed')
    subject = r2.value
    const r3 = await saveScore(subject, 'c1', { label: 'Q3', score: null, maxScore: 20 })
    if (!r3.ok) throw new Error('save failed')
    subject = r3.value

    const loaded = await subjectsRepo.get(subject.id)
    const scores = loaded?.components[0].scores ?? []
    expect(scores.map((s) => s.score)).toEqual([18, 0, null])
  })

  it('edits and clears a score; preserves unrelated scores and IDs', async () => {
    const created = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: [{ id: 'c1', name: 'Quizzes', weight: 100, scores: [
      { id: 's1', label: 'Q1', score: 10, maxScore: 20 },
      { id: 's2', label: 'Q2', score: 15, maxScore: 20 },
    ] }] })
    if (!created.ok) throw new Error('create failed')
    const edited = await saveScore(created.value, 'c1', { id: 's1', label: 'Q1 edited', score: null, maxScore: 20 })
    expect(edited.ok).toBe(true)
    if (!edited.ok) return
    expect(edited.value.components[0].scores.find((s) => s.id === 's1')?.score).toBeNull()
    expect(edited.value.components[0].scores.find((s) => s.id === 's2')?.score).toBe(15)

    const removed = await deleteScore(edited.value, 'c1', 's2')
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    expect(removed.value.components[0].scores.map((s) => s.id)).toEqual(['s1'])
  })

  it('rejects invalid scores', async () => {
    const created = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: [{ id: 'c1', name: 'Quizzes', weight: 100, scores: [] }] })
    if (!created.ok) throw new Error('create failed')
    const bad1 = await saveScore(created.value, 'c1', { label: 'Q1', score: -1, maxScore: 20 })
    const bad2 = await saveScore(created.value, 'c1', { label: 'Q1', score: 21, maxScore: 20 })
    const bad3 = await saveScore(created.value, 'c1', { label: 'Q1', score: 5, maxScore: 0 })
    const bad4 = await saveScore(created.value, 'c1', { label: 'Q1', score: NaN, maxScore: 20 })
    expect(bad1.ok).toBe(false)
    expect(bad2.ok).toBe(false)
    expect(bad3.ok).toBe(false)
    expect(bad4.ok).toBe(false)
    const loaded = await subjectsRepo.get(created.value.id)
    expect(loaded?.components[0].scores).toHaveLength(0)
  })
})

describe('grading integration + runtime validation', () => {
  it('recalculates component/subject after score updates and preserves drop-lowest', async () => {
    const created = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: [
      { id: 'c1', name: 'Quizzes', weight: 30, dropLowest: 1, scores: [
        { id: 's1', label: 'Q1', score: 5, maxScore: 10 },
        { id: 's2', label: 'Q2', score: 9, maxScore: 10 },
      ]},
      { id: 'c2', name: 'Final', weight: 70, scores: [{ id: 's3', label: 'Final', score: 80, maxScore: 100 }] },
    ] })
    if (!created.ok) throw new Error('create failed')
    const pred1 = calculateSubjectPrediction(created.value.components)
    expect(pred1.ok).toBe(true)
    if (!pred1.ok) return
    // quizzes drops 5/10 keeps 9/10 = 90; final 80; current = (90*30 + 80*70)/100 = 83
    expect(pred1.value.current).toBeCloseTo(83, 10)

    const updated = await saveScore(created.value, 'c2', { id: 's3', label: 'Final', score: 100, maxScore: 100 })
    if (!updated.ok) throw new Error('update failed')
    const pred2 = calculateSubjectPrediction(updated.value.components)
    expect(pred2.ok && pred2.value.current).toBeCloseTo(97, 10)

    const comp = updated.value.components[0]
    const dropped = applyDropLowest(comp.scores, comp.dropLowest)
    expect(dropped.dropped.map((s) => s.id)).toEqual(['s1'])
    const pct = calculateComponentPercent(comp)
    expect(pct.ok && pct.value.percent).toBeCloseTo(90, 10)
  })

  it('detects invalid persisted record without crashing/deleting', async () => {
    const bad: any = { id: 'bad', name: 'Bad', units: 3, components: [{ id: 'c1', name: 'Q', weight: 20, scores: [] }] } // total != 100
    await subjectsRepo.put(bad)
    const loaded = await subjectsRepo.get('bad')
    const checked = validatePersistedSubject(loaded)
    expect(checked.ok).toBe(false)
    expect(await subjectsRepo.get('bad')).toBeTruthy() // preserved
  })
})


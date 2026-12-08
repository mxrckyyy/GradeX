import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME } from '../../db/schema'
import { closeDatabase, openDatabase, resetDatabaseForTests } from '../../db/client'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { migrateLegacySubjectToPeriodV2, validatePersistedSubject } from './subjectService'
import type { Subject } from '../../types'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve(); req.onerror = () => reject(req.error); req.onblocked = () => reject(new Error('blocked'))
  })
}

const legacy: Subject = {
  id: 'sub-1', name: 'Math', units: 3, gradingModel: 'legacy-v1', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z',
  components: [
    { id: 'c1', name: 'Quizzes', weight: 40, scores: [{ id: 's1', label: 'Q1', score: null, maxScore: 10 }, { id: 's2', label: 'Q2', score: 0, maxScore: 10 }] },
    { id: 'c2', name: 'Exam', weight: 60, scores: [{ id: 's3', label: 'E1', score: 80, maxScore: 100 }] },
  ],
}

beforeEach(async () => { resetDatabaseForTests(); await deleteDb(DB_NAME); await openDatabase() })
afterEach(async () => { await closeDatabase(); resetDatabaseForTests() })

describe('legacy to period-v2 migration', () => {
  it('blocks save when mapped categories do not form a valid period-v2 structure (partial/incomplete mapping)', async () => {
    await subjectsRepo.put(legacy)
    const result = await migrateLegacySubjectToPeriodV2(legacy, [
      { componentId: 'c1', destination: { type: 'class-standing', periodId: 'prelim' } },
      { componentId: 'c2', destination: { type: 'unmapped' } },
    ])
    expect(result.ok).toBe(false) // only prelim gets 40%; midterm/final remain empty => invalid
    if (result.ok) return
    expect(result.issues.length).toBeGreaterThan(0)
  })

  it('migrates safely when mapped weights are valid for all periods and preserves original scores/null-vs-zero', async () => {
    const validLegacy: Subject = {
      ...legacy,
      components: [
        { id: 'c1', name: 'Quizzes', weight: 100, scores: [{ id: 's1', label: 'Q1', score: null, maxScore: 10 }, { id: 's2', label: 'Q2', score: 0, maxScore: 10 }] },
        { id: 'c2', name: 'Activities', weight: 100, scores: [{ id: 's3', label: 'A1', score: 9, maxScore: 10 }] },
        { id: 'c3', name: 'Project', weight: 100, scores: [{ id: 's4', label: 'P1', score: 10, maxScore: 10 }] },
      ],
    }
    await subjectsRepo.put(validLegacy)
    const result = await migrateLegacySubjectToPeriodV2(validLegacy, [
      { componentId: 'c1', destination: { type: 'class-standing', periodId: 'prelim' } },
      { componentId: 'c2', destination: { type: 'class-standing', periodId: 'midterm' } },
      { componentId: 'c3', destination: { type: 'class-standing', periodId: 'final' } },
    ])
    expect(result.ok).toBe(true)
    if (!result.ok) throw new Error(`migration unexpectedly failed: ${result.message} :: ${JSON.stringify(result.issues)}`)
    expect(result.value.gradingModel).toBe('period-v2')
    expect(result.value.legacyComponents?.[0].scores[0].score).toBeNull()
    expect(result.value.legacyComponents?.[0].scores[1].score).toBe(0)
    const prelim = result.value.gradingPeriods?.find(p => p.id === 'prelim')!
    expect(prelim.classStandingCategories[0].scores).toHaveLength(2)
    expect(prelim.classStandingCategories[0].scores[0].score).toBeNull()
    expect(prelim.classStandingCategories[0].scores[1].score).toBe(0)
    // original record preserved in stored legacyComponents; not deleted
    const stored = await subjectsRepo.get('sub-1') as any
    expect(stored.legacyComponents[0].id).toBe('c1')
    expect(stored.legacyComponents).toHaveLength(3)
    expect(stored.components).toEqual([])
  })

  it('rejects unsafe major exam mapping', async () => {
    const result = await migrateLegacySubjectToPeriodV2(legacy, [
      { componentId: 'c1', destination: { type: 'major-exam', periodId: 'prelim' } },
      { componentId: 'c2', destination: { type: 'unmapped' } },
    ])
    expect(result.ok).toBe(false)
  })
})

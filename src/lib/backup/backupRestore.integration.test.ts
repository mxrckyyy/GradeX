import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { DB_NAME } from '../../db/schema'
import { closeDatabase, openDatabase, resetDatabaseForTests } from '../../db/client'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { templatesRepo } from '../../repositories/templatesRepo'
import { settingsRepo } from '../../repositories/settingsRepo'
import { buildBackupPayload, restoreBackupPayload, validateBackupPayload } from './backupService'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve(); req.onerror = () => reject(req.error); req.onblocked = () => reject(new Error('blocked'))
  })
}

const subject = {
  id: 'sub-1', name: 'Math', units: 3, gradingModel: 'legacy-v1' as const,
  components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 's1', label: 'Q1', score: null, maxScore: 10 }, { id: 's2', label: 'Q2', score: 0, maxScore: 10 }] }],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z'
}

beforeEach(async () => { resetDatabaseForTests(); await deleteDb(DB_NAME); await openDatabase() })
afterEach(async () => { await closeDatabase(); resetDatabaseForTests() })

describe('backup restore integration', () => {
  it('exports and restores into isolated DB preserving null/zero and IDs', async () => {
    await subjectsRepo.put(subject as any)
    await templatesRepo.put({ id:'tpl-1', name:'T', gradingModel:'legacy-v1', components:[{name:'Quiz',weight:100}], createdAt:'a', updatedAt:'b' } as any)
    await settingsRepo.put({ gradingScale:'percentage', passingMark:75, targetGrade:90 })
    const payload = await buildBackupPayload()
    const validated = validateBackupPayload(payload)
    expect(validated.ok).toBe(true)
    if (!validated.ok) return

    // restore into fresh DB
    await closeDatabase(); resetDatabaseForTests(); await deleteDb(DB_NAME); await openDatabase()
    await restoreBackupPayload(validated.backup)
    const restored = await subjectsRepo.get('sub-1') as any
    expect(restored.components[0].scores[0].score).toBeNull()
    expect(restored.components[0].scores[1].score).toBe(0)
    expect(restored.createdAt).toBe('2026-01-01T00:00:00.000Z')
    const templates = await templatesRepo.list() as any[]
    expect(templates[0].id).toBe('tpl-1')
  })

  it('preview/validation does not mutate database', async () => {
    await subjectsRepo.put(subject as any)
    const before = await subjectsRepo.get('sub-1')
    const bad = { nope: true }
    const result = validateBackupPayload(bad)
    expect(result.ok).toBe(false)
    const after = await subjectsRepo.get('sub-1')
    expect(after).toEqual(before)
  })
})

import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { openDatabase, closeDatabase, resetDatabaseForTests } from '../../db/client'
import { DB_NAME } from '../../db/schema'
import { templatesRepo } from '../../repositories/templatesRepo'
import { subjectsRepo } from '../../repositories/subjectsRepo'
import { createTemplate, updateTemplate, deleteTemplate, validatePersistedTemplate, templateToSubjectComponents } from './templateService'
import { createSubject } from '../subjects/subjectService'

async function deleteDb(name: string) {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error(`deleteDatabase blocked for ${name}`))
  })
}

const validComponents = () => ([
  { name: 'Quizzes', weight: 30, dropLowest: 1 },
  { name: 'Midterm', weight: 30 },
  { name: 'Final', weight: 40 },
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

describe('template persistence/service', () => {
  it('creates, lists, reads, updates, deletes template', async () => {
    const created = await createTemplate({ name: 'Lecture', components: validComponents() })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.value.id).toBeTruthy()
    expect((await templatesRepo.list())).toHaveLength(1)
    expect((await templatesRepo.get(created.value.id))?.name).toBe('Lecture')

    const updated = await updateTemplate(created.value, { name: 'Lecture v2', components: validComponents() })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return
    expect(updated.value.id).toBe(created.value.id)
    expect(updated.value.createdAt).toBe(created.value.createdAt)
    expect(updated.value.updatedAt).not.toBe(created.value.updatedAt)

    await deleteTemplate(created.value.id)
    expect(await templatesRepo.get(created.value.id)).toBeUndefined()
  })

  it('persists after reopen', async () => {
    const created = await createTemplate({ name: 'Lecture', components: validComponents() })
    if (!created.ok) throw new Error('create failed')
    await closeDatabase(); resetDatabaseForTests(); await openDatabase()
    const list = await templatesRepo.list()
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Lecture')
  })

  it('empty DB returns empty list', async () => {
    expect(await templatesRepo.list()).toEqual([])
  })
})

describe('template validation', () => {
  it('rejects invalid totals and invalid fields', async () => {
    expect((await createTemplate({ name: 'Bad', components: [{ name: 'Q', weight: 90 }] })).ok).toBe(false)
    expect((await createTemplate({ name: 'Bad', components: [{ name: 'Q', weight: 110 }] })).ok).toBe(false)
    expect((await createTemplate({ name: '', components: validComponents() })).ok).toBe(false)
    expect((await createTemplate({ name: 'Bad', components: [{ name: '', weight: 100 }] })).ok).toBe(false)
    expect((await createTemplate({ name: 'Bad', components: [{ name: 'Q', weight: 100, dropLowest: -1 }] })).ok).toBe(false)
    expect((await createTemplate({ name: 'Bad', components: [{ name: 'Q', weight: 100, dropLowest: 1.5 }] })).ok).toBe(false)
  })

  it('accepts tolerance boundary and zero-weight component when total valid', async () => {
    const ok = await createTemplate({ name: 'Ok', components: [{ name: 'Main', weight: 100 }, { name: 'Bonus', weight: 0 }] })
    expect(ok.ok).toBe(true)
  })

  it('detects malformed persisted template but leaves it stored', async () => {
    const bad: any = { id: 'bad', name: 'Bad', components: [{ name: 'Q', weight: 20 }] }
    await templatesRepo.put(bad)
    const checked = validatePersistedTemplate(await templatesRepo.get('bad'))
    expect(checked.ok).toBe(false)
    expect(await templatesRepo.get('bad')).toBeTruthy()
  })
})

describe('template application to new subject', () => {
  it('creates independent subject components with fresh IDs and empty scores', async () => {
    const tpl = await createTemplate({ name: 'Lecture', components: validComponents() })
    if (!tpl.ok) throw new Error('create failed')
    const comps = templateToSubjectComponents(tpl.value)
    expect(comps).toHaveLength(3)
    expect(comps.every((c) => c.scores.length === 0)).toBe(true)
    expect(new Set(comps.map((c) => c.id)).size).toBe(3)
    // component IDs must not be template component IDs (template components have no IDs)
    const subject = await createSubject({ name: 'Math', units: 3, excludeFromGWA: false, components: comps })
    expect(subject.ok).toBe(true)
    if (!subject.ok) return

    // template unchanged
    const tplAfter = await templatesRepo.get(tpl.value.id)
    expect(tplAfter?.name).toBe('Lecture')
    expect(tplAfter?.components).toHaveLength(3)

    // editing/deleting template does not affect subject
    await updateTemplate(tpl.value, { name: 'Lecture changed', components: [{ name: 'Only', weight: 100 }] })
    const subjAfterTplEdit = await subjectsRepo.get(subject.value.id)
    expect(subjAfterTplEdit?.components).toHaveLength(3)
    expect(subjAfterTplEdit?.components[0].name).toBe('Quizzes')

    await deleteTemplate(tpl.value.id)
    const subjAfterTplDelete = await subjectsRepo.get(subject.value.id)
    expect(subjAfterTplDelete?.name).toBe('Math')
  })
})

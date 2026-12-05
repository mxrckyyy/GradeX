import { useCallback, useEffect, useState } from 'react'
import { openDatabase } from '../db/client'
import { subjectsRepo } from '../repositories/subjectsRepo'
import type { Subject } from '../types'
import { createSubject, deleteSubject, updateSubject, validatePersistedSubject, type SaveResult } from '../lib/subjects/subjectService'

export type InvalidStoredSubject = { id?: string; issues: string[] }

export function useSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [invalidRecords, setInvalidRecords] = useState<InvalidStoredSubject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await openDatabase()
      const records = await subjectsRepo.list()
      const valid: Subject[] = []
      const invalid: InvalidStoredSubject[] = []
      for (const record of records) {
        const checked = validatePersistedSubject(record)
        if (checked.ok) valid.push(checked.subject)
        else invalid.push({ id: (record as any)?.id, issues: checked.issues.map((i) => i.message) })
      }
      setSubjects(valid)
      setInvalidRecords(invalid)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load subjects.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const create = useCallback(async (input: Parameters<typeof createSubject>[0]): Promise<SaveResult<Subject>> => {
    try {
      const result = await createSubject(input)
      if (result.ok) setSubjects((prev) => [result.value, ...prev.filter((s) => s.id !== result.value.id)])
      return result
    } catch (e) {
      return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to save subject.' }
    }
  }, [])

  const update = useCallback(async (existing: Subject, input: Parameters<typeof updateSubject>[1]): Promise<SaveResult<Subject>> => {
    try {
      const result = await updateSubject(existing, input)
      if (result.ok) setSubjects((prev) => prev.map((s) => s.id === result.value.id ? result.value : s))
      return result
    } catch (e) {
      return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to update subject.' }
    }
  }, [])

  const remove = useCallback(async (id: string): Promise<{ ok: true } | { ok: false; message: string }> => {
    try {
      await deleteSubject(id)
      setSubjects((prev) => prev.filter((s) => s.id !== id))
      return { ok: true }
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Failed to delete subject.' }
    }
  }, [])

  return { subjects, invalidRecords, loading, error, refresh: load, create, update, remove }
}

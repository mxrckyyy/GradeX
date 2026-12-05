import { useCallback, useEffect, useState } from 'react'
import { openDatabase } from '../db/client'
import { subjectsRepo } from '../repositories/subjectsRepo'
import type { Subject } from '../types'
import { deleteScore, saveScore, updateSubject, validatePersistedSubject, type SaveResult } from '../lib/subjects/subjectService'

export function useSubject(subjectId: string | undefined) {
  const [subject, setSubject] = useState<Subject | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [invalidIssues, setInvalidIssues] = useState<string[]>([])

  const load = useCallback(async () => {
    if (!subjectId) {
      setSubject(null)
      setLoading(false)
      setNotFound(true)
      return
    }
    setLoading(true)
    setError(null)
    setNotFound(false)
    setInvalidIssues([])
    try {
      await openDatabase()
      const record = await subjectsRepo.get(subjectId)
      if (!record) {
        setSubject(null)
        setNotFound(true)
        return
      }
      const checked = validatePersistedSubject(record)
      if (!checked.ok) {
        setSubject(null)
        setInvalidIssues(checked.issues.map((i) => i.message))
        return
      }
      setSubject(checked.subject)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load subject.')
    } finally {
      setLoading(false)
    }
  }, [subjectId])

  useEffect(() => { void load() }, [load])

  const update = useCallback(async (input: Parameters<typeof updateSubject>[1]): Promise<SaveResult<Subject>> => {
    if (!subject) return { ok: false, issues: [], message: 'Subject not loaded.' }
    try {
      const result = await updateSubject(subject, input)
      if (result.ok) setSubject(result.value)
      return result
    } catch (e) {
      return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to update subject.' }
    }
  }, [subject])

  const saveScoreRecord = useCallback(async (componentId: string, scoreInput: Parameters<typeof saveScore>[2]): Promise<SaveResult<Subject>> => {
    if (!subject) return { ok: false, issues: [], message: 'Subject not loaded.' }
    try {
      const result = await saveScore(subject, componentId, scoreInput)
      if (result.ok) setSubject(result.value)
      return result
    } catch (e) {
      return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to save score.' }
    }
  }, [subject])

  const removeScore = useCallback(async (componentId: string, scoreId: string): Promise<SaveResult<Subject>> => {
    if (!subject) return { ok: false, issues: [], message: 'Subject not loaded.' }
    try {
      const result = await deleteScore(subject, componentId, scoreId)
      if (result.ok) setSubject(result.value)
      return result
    } catch (e) {
      return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to delete score.' }
    }
  }, [subject])

  return { subject, loading, error, notFound, invalidIssues, refresh: load, update, saveScoreRecord, removeScore, setSubject }
}

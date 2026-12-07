import { useCallback, useEffect, useState } from 'react'
import { openDatabase } from '../db/client'
import { templatesRepo } from '../repositories/templatesRepo'
import type { Template } from '../types'
import { createPeriodV2Template, createTemplate, deleteTemplate, updatePeriodV2Template, updateTemplate, validatePersistedTemplate, type SaveResult } from '../lib/templates/templateService'

export function useTemplates() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [invalidRecords, setInvalidRecords] = useState<Array<{ id?: string; issues: string[] }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await openDatabase()
      const records = await templatesRepo.list()
      const valid: Template[] = []
      const invalid: Array<{ id?: string; issues: string[] }> = []
      for (const record of records) {
        const checked = validatePersistedTemplate(record)
        if (checked.ok) valid.push(checked.template)
        else invalid.push({ id: (record as any)?.id, issues: checked.issues.map((i) => i.message) })
      }
      setTemplates(valid)
      setInvalidRecords(invalid)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load templates.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const create = useCallback(async (input: Parameters<typeof createTemplate>[0]) => {
    try { const result = await createTemplate(input); if (result.ok) setTemplates((prev) => [result.value, ...prev.filter((t) => t.id !== result.value.id)]); return result } catch (e) { return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to save template.' } as SaveResult<Template> }
  }, [])
  const update = useCallback(async (existing: Template, input: Parameters<typeof updateTemplate>[1]) => {
    try { const result = await updateTemplate(existing, input); if (result.ok) setTemplates((prev) => prev.map((t) => t.id === result.value.id ? result.value : t)); return result } catch (e) { return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to update template.' } as SaveResult<Template> }
  }, [])
  const createPeriodV2 = useCallback(async (input: Parameters<typeof createPeriodV2Template>[0]) => {
    try { const result = await createPeriodV2Template(input); if (result.ok) setTemplates((prev) => [result.value, ...prev.filter((t) => t.id !== result.value.id)]); return result } catch (e) { return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to save template.' } as SaveResult<Template> }
  }, [])
  const updatePeriodV2 = useCallback(async (existing: Template, input: Parameters<typeof updatePeriodV2Template>[1]) => {
    try { const result = await updatePeriodV2Template(existing, input); if (result.ok) setTemplates((prev) => prev.map((t) => t.id === result.value.id ? result.value : t)); return result } catch (e) { return { ok: false, issues: [], message: e instanceof Error ? e.message : 'Failed to update template.' } as SaveResult<Template> }
  }, [])
  const remove = useCallback(async (id: string) => {
    try { await deleteTemplate(id); setTemplates((prev) => prev.filter((t) => t.id !== id)); return { ok: true as const } } catch (e) { return { ok: false as const, message: e instanceof Error ? e.message : 'Failed to delete template.' } }
  }, [])

  return { templates, invalidRecords, loading, error, refresh: load, create, update, remove, createPeriodV2, updatePeriodV2 }
}

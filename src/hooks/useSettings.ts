import { useCallback, useEffect, useState } from 'react'
import { openDatabase } from '../db/client'
import { DEFAULT_SETTINGS, type Settings } from '../types'
import { loadSettings, saveSettings, type SettingsIssue } from '../lib/settings/settingsService'

export function useSettings() {
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await openDatabase()
      const loaded = await loadSettings()
      setSettings(loaded)
      return loaded
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load settings.'
      setError(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const save = useCallback(async (input: unknown): Promise<{ ok: true; settings: Settings } | { ok: false; issues: SettingsIssue[]; message: string }> => {
    setSaving(true)
    setError(null)
    try {
      const result = await saveSettings(input)
      if (result.ok) {
        setSettings(result.settings)
      } else {
        setError(result.message)
      }
      return result
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to save settings.'
      setError(message)
      return { ok: false, issues: [], message }
    } finally {
      setSaving(false)
    }
  }, [])

  return { settings, loading, saving, error, refresh: load, save }
}

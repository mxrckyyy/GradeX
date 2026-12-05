import { useEffect, useRef, useState } from 'react'
import { Download, Upload, Shield, Info, FlaskConical, Copy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, Field, Input, Modal, SectionHeader } from '../components/ui'
import { exportBackup, readBackupFile, restoreBackupPayload } from '../lib/backup/backupService'
import type { BackupPreview, BackupPayload } from '../lib/backup/backupTypes'
import { subjectsRepo } from '../repositories/subjectsRepo'
import { templatesRepo } from '../repositories/templatesRepo'
import { useSettings } from '../hooks/useSettings'
import type { GradingScale } from '../types'

export function Profile() {
  const { settings, loading: settingsLoading, saving, error: settingsError, save } = useSettings()
  const [gradingScale, setGradingScale] = useState<GradingScale>('percentage')
  const [passingMark, setPassingMark] = useState('75')
  const [targetGrade, setTargetGrade] = useState('90')
  const [hydrated, setHydrated] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [backupBusy, setBackupBusy] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [restoreBusy, setRestoreBusy] = useState(false)
  const [restoreFileName, setRestoreFileName] = useState<string | null>(null)
  const [restorePreview, setRestorePreview] = useState<BackupPreview | null>(null)
  const [restorePayload, setRestorePayload] = useState<BackupPayload | null>(null)
  const [restoreErrors, setRestoreErrors] = useState<string[]>([])
  const [restoreConfirmed, setRestoreConfirmed] = useState(false)
  const [currentCounts, setCurrentCounts] = useState<{ subjects: number; templates: number } | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (settingsLoading) return
    setGradingScale(settings.gradingScale)
    setPassingMark(String(settings.passingMark))
    setTargetGrade(String(settings.targetGrade))
    setHydrated(true)
  }, [settingsLoading, settings.gradingScale, settings.passingMark, settings.targetGrade])

  async function handleSavePreferences() {
    setNotice(null)
    setError(null)
    if (passingMark.trim() === '' || targetGrade.trim() === '') {
      setError('Passing mark and target grade are required.')
      return
    }
    const p = Number(passingMark)
    const t = Number(targetGrade)
    if (!Number.isFinite(p) || !Number.isFinite(t) || p < 0 || p > 100 || t < 0 || t > 100) {
      setError('Passing mark and target grade must be numbers between 0 and 100.')
      return
    }
    if (gradingScale !== 'percentage' && gradingScale !== 'philippine') {
      setError('Select a supported grading scale.')
      return
    }
    const result = await save({ gradingScale, passingMark: p, targetGrade: t })
    if (!result.ok) {
      setError(result.message)
      return
    }
    setNotice('Preferences saved on this device.')
  }

  async function handleExport() {
    if (backupBusy) return
    setBackupBusy(true)
    setError(null)
    try {
      await exportBackup()
      setNotice('Backup downloaded. Keep the JSON file somewhere safe.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Backup export failed.')
    } finally {
      setBackupBusy(false)
    }
  }

  async function openRestore() {
    setRestoreOpen(true)
    setRestoreFileName(null)
    setRestorePreview(null)
    setRestorePayload(null)
    setRestoreErrors([])
    setRestoreConfirmed(false)
    setError(null)
    try {
      const [subjects, templates] = await Promise.all([subjectsRepo.list(), templatesRepo.list()])
      setCurrentCounts({ subjects: subjects.length, templates: templates.length })
    } catch {
      setCurrentCounts(null)
    }
  }

  async function handleFileChange(file: File | null) {
    setRestorePreview(null)
    setRestorePayload(null)
    setRestoreErrors([])
    setRestoreConfirmed(false)
    setRestoreFileName(file?.name ?? null)
    if (!file) return
    const result = await readBackupFile(file)
    if (!result.ok) {
      setRestoreErrors(result.errors)
      return
    }
    setRestorePreview(result.preview)
    setRestorePayload(result.backup)
  }

  async function handleRestore() {
    if (!restorePayload || !restoreConfirmed || restoreBusy) return
    setRestoreBusy(true)
    setError(null)
    try {
      await restoreBackupPayload(restorePayload)
      setNotice('Backup restored successfully. Reloading local data...')
      setRestoreOpen(false)
      // Safe refresh after successful transaction so all mounted hooks/pages reload restored DB state.
      window.setTimeout(() => window.location.reload(), 400)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Restore failed. Your existing local data was not replaced.')
    } finally {
      setRestoreBusy(false)
    }
  }

  const formDisabled = settingsLoading || saving || !hydrated

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div className="eyebrow">Profile</div>
        <h1 className="page-title">Settings & preferences</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Manage local preferences, backups, and app information. No account or cloud features.</p>
      </div>

      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}
      {error ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(248,113,113,0.35)', color: '#fecaca', fontSize: 13 }}>{error}</div> : null}
      {settingsError && !error ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(251,191,36,0.28)', color: '#f6d58a', fontSize: 13 }}>Settings load issue: {settingsError}</div> : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
        <Card style={{ gridColumn: 'span 12', padding: 20 }} className="profile-left">
          <SectionHeader title="Grading preferences" subtitle="Store-only in v1. Philippine transmutation is not implemented." />
          <Field label="Grading scale">
            <div role="group" aria-label="Grading scale" aria-describedby="scale-hint" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button type="button" variant={gradingScale === 'percentage' ? 'primary' : 'secondary'} size="sm" disabled={formDisabled} onClick={() => { setGradingScale('percentage'); setNotice(null) }} aria-pressed={gradingScale === 'percentage'}>Percentage</Button>
              <Button type="button" variant={gradingScale === 'philippine' ? 'primary' : 'secondary'} size="sm" disabled={formDisabled} onClick={() => { setGradingScale('philippine'); setNotice(null) }} aria-pressed={gradingScale === 'philippine'}>Philippine (stored)</Button>
            </div>
          </Field>
          <p className="field-hint" id="scale-hint" style={{ marginTop: -8, marginBottom: 16 }}>Philippine scale selection is stored for future support only. No transmutation rules are applied in v1.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 }}>
            <Field label="Passing mark" htmlFor="passing"><Input id="passing" type="number" min={0} max={100} value={passingMark} disabled={formDisabled} onChange={(e) => { setPassingMark(e.target.value); setNotice(null) }} /></Field>
            <Field label="Target grade" htmlFor="target"><Input id="target" type="number" min={0} max={100} value={targetGrade} disabled={formDisabled} onChange={(e) => { setTargetGrade(e.target.value); setNotice(null) }} /></Field>
          </div>
          <Button onClick={() => void handleSavePreferences()} disabled={formDisabled}>{saving ? 'Saving preferences…' : settingsLoading ? 'Loading preferences…' : 'Save preferences'}</Button>
        </Card>

        <div style={{ gridColumn: 'span 12' }} className="profile-right">
          <Card style={{ padding: 20, marginBottom: 16 }}>
            <SectionHeader title="Data management" subtitle="Local-only backup and restore. You control the JSON file." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Button variant="secondary" onClick={() => void handleExport()} disabled={backupBusy}><Download size={16} aria-hidden="true" /> {backupBusy ? 'Creating backup…' : 'Create backup'}</Button>
              <Button variant="secondary" onClick={() => void openRestore()}><Upload size={16} aria-hidden="true" /> Restore backup</Button>
            </div>
            <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'flex-start', color: 'var(--color-text-secondary)', fontSize: 13 }}>
              <Shield size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <p style={{ margin: 0 }}>Backups include your subjects, templates, and settings stored on this device. Restore replaces current local data only after you confirm.</p>
            </div>
          </Card>

          <Card style={{ padding: 20, marginBottom: 16 }}>
            <SectionHeader title="Planning & templates" subtitle="Quick access to v1 planning tools." />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/simulator" className="btn btn-secondary"><FlaskConical size={16} aria-hidden="true" /> What-If Simulator</Link>
              <Link to="/templates" className="btn btn-secondary"><Copy size={16} aria-hidden="true" /> Manage templates</Link>
            </div>
          </Card>

          <Card style={{ padding: 20 }}>
            <SectionHeader title="App information" subtitle="Gradex identity and version." action={<Info size={18} color="var(--color-accent-soft)" aria-hidden="true" />} />
            {[
              ['Application', 'Gradex'],
              ['Tagline', 'Grades. Progress. Simplified.'],
              ['Version', '0.1.0'],
              ['Data mode', 'Local-only (IndexedDB)'],
              ['Offline', 'PWA app-shell caching after first load'],
              ['Backup', 'JSON export/import (local file)'],
            ].map(([k, v], i, arr) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--color-border)' }}>
                <span className="muted" style={{ fontSize: 14 }}>{k}</span>
                <span style={{ fontSize: 14, fontWeight: 600, textAlign: 'right' }}>{v}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <Modal open={restoreOpen} title="Restore backup" description="Select a Gradex JSON backup, review it, then explicitly confirm replacement." onClose={() => !restoreBusy && setRestoreOpen(false)}
        footer={<>
          <Button variant="ghost" onClick={() => setRestoreOpen(false)} disabled={restoreBusy}>Cancel</Button>
          <Button variant="danger" onClick={() => void handleRestore()} disabled={!restorePayload || !restoreConfirmed || restoreBusy}>{restoreBusy ? 'Restoring…' : 'Replace local data'}</Button>
        </>}>
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="card-muted" style={{ padding: 14, fontSize: 14, color: 'var(--color-text-secondary)' }}>
            <p style={{ margin: 0, fontWeight: 700, color: '#ffb4b4' }}>This replaces current local data.</p>
            <p style={{ margin: '8px 0 0' }}>If you continue, existing subjects, templates, and settings on this device will be replaced by the backup contents. Data created after the backup may be lost.</p>
          </div>

          <Field label="Backup file" htmlFor="restore-file" hint="Choose a .json file exported from Gradex.">
            <input ref={fileRef} id="restore-file" className="input" type="file" accept="application/json,.json" aria-describedby="restore-file-hint" onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)} disabled={restoreBusy} />
          </Field>
          {restoreFileName ? <div className="muted" style={{ fontSize: 12 }}>Selected file: {restoreFileName}</div> : null}

          {restoreErrors.length > 0 ? (
            <div role="alert" style={{ padding: 12, borderRadius: 12, border: '1px solid rgba(248,113,113,0.35)', background: 'rgba(248,113,113,0.06)', color: '#fecaca', fontSize: 13 }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>Backup cannot be restored.</div>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{restoreErrors.slice(0, 5).map((err, i) => <li key={i}>{err}</li>)}</ul>
            </div>
          ) : null}

          {restorePreview ? (
            <div className="card-muted" style={{ padding: 14, fontSize: 14 }}>
              <div style={{ fontWeight: 700, marginBottom: 8 }}>Backup preview</div>
              <div style={{ display: 'grid', gap: 6, color: 'var(--color-text-secondary)' }}>
                <div>Exported: <span style={{ color: 'var(--color-text)' }}>{new Date(restorePreview.exportedAt).toLocaleString()}</span></div>
                <div>Backup version: <span style={{ color: 'var(--color-text)' }}>{restorePreview.backupVersion}</span> (schema {restorePreview.schemaVersion})</div>
                <div>Subjects in backup: <span style={{ color: 'var(--color-text)' }}>{restorePreview.subjectCount}</span>{currentCounts ? <span className="muted"> (current: {currentCounts.subjects})</span> : null}</div>
                <div>Templates in backup: <span style={{ color: 'var(--color-text)' }}>{restorePreview.templateCount}</span>{currentCounts ? <span className="muted"> (current: {currentCounts.templates})</span> : null}</div>
                <div>Total units in backup: <span style={{ color: 'var(--color-text)' }}>{restorePreview.totalUnits}</span></div>
                <div>Settings: <span style={{ color: 'var(--color-text)' }}>{restorePreview.settings.gradingScale}, pass {restorePreview.settings.passingMark}, target {restorePreview.settings.targetGrade}</span></div>
              </div>
            </div>
          ) : null}

          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, color: 'var(--color-text-secondary)' }}>
            <input type="checkbox" checked={restoreConfirmed} onChange={(e) => setRestoreConfirmed(e.target.checked)} disabled={!restorePayload || restoreBusy} />
            <span>I understand this will replace current local subjects, templates, and settings with the selected backup.</span>
          </label>
        </div>
      </Modal>

      <style>{`
        @media (min-width: 980px) {
          .profile-left { grid-column: span 7 !important; }
          .profile-right { grid-column: span 5 !important; }
        }
      `}</style>
    </div>
  )
}

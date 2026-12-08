import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Pencil, Trash2, FlaskConical, X } from 'lucide-react'
import type { GradeComponent, GradingPeriodId, Score, Subject } from '../types'
import { Button, Card, EmptyState, Field, Input, Modal, ProgressBar, SectionHeader } from '../components/ui'
import { formatDate, scoreText } from '../lib/utils'
import { useSubject } from '../hooks/useSubject'
import { deleteSubject, getWeightValidation, newId, saveMajorExamScore, savePeriodCategoryScore, deletePeriodCategoryScore, updatePeriodV2Subject, migrateLegacySubjectToPeriodV2, type LegacyComponentMapping } from '../lib/subjects/subjectService'
import { applyDropLowest, calculateComponentPercent, calculateOverallSubjectGrade, calculatePeriodGrade, calculateSubjectPrediction, formatGrade, formatPercentWhole, PERIOD_LABELS, validateScoreEntry } from '../lib/grading'

type ScoreForm = { componentId: string; scoreId?: string; label: string; score: string; maxScore: string; date: string; notRecorded: boolean }
const emptyScore: ScoreForm = { componentId: '', label: '', score: '', maxScore: '100', date: '', notRecorded: false }
type ComponentForm = { id: string; name: string; weight: string; dropLowest: string }
type SubjectForm = { name: string; units: string; excludeFromGWA: boolean; components: ComponentForm[] }
function toComponentForms(subject: Subject): ComponentForm[] { return (subject.components ?? []).map((c) => ({ id: c.id, name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' })) }
function parseComponentForms(forms: ComponentForm[], existing?: Subject | null): { components: GradeComponent[]; issues: string[] } {
  const issues: string[] = []
  const components: GradeComponent[] = forms.map((c, i) => {
    const name = c.name.trim(); if (!name) issues.push(`Component ${i + 1} name is required.`)
    const weight = c.weight.trim() === '' ? NaN : Number(c.weight); if (!Number.isFinite(weight)) issues.push(`Component ${i + 1} weight must be a number.`)
    let dropLowest: number | undefined = undefined
    if (c.dropLowest.trim() !== '') { const raw = Number(c.dropLowest); if (!Number.isInteger(raw) || raw < 0) issues.push(`Component ${i + 1} drop-lowest must be a non-negative integer.`); else dropLowest = raw }
    const existingComp = existing?.components.find((ec) => ec.id === c.id)
    return { id: c.id || newId('comp'), name, weight, ...(dropLowest !== undefined ? { dropLowest } : {}), scores: existingComp?.scores ?? [] }
  })
  return { components, issues }
}

export function SubjectDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { subject, loading, error, notFound, invalidIssues, refresh, update, saveScoreRecord, removeScore } = useSubject(id)
  const [scoreModal, setScoreModal] = useState<ScoreForm | null>(null)
  const [deleteScore, setDeleteScore] = useState<{ componentId: string; scoreId: string; label: string } | null>(null)
  const [deleteSubjectOpen, setDeleteSubjectOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [subjectForm, setSubjectForm] = useState<SubjectForm | null>(null)
  const [componentToRemove, setComponentToRemove] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [periodId, setPeriodId] = useState<GradingPeriodId>('prelim')
  const [catScoreModal, setCatScoreModal] = useState<(ScoreForm & { periodId: GradingPeriodId }) | null>(null)
  const [examModal, setExamModal] = useState<{ periodId: GradingPeriodId; score: string; maxScore: string; notRecorded: boolean } | null>(null)
  const [migrateOpen, setMigrateOpen] = useState(false)
  const [mappings, setMappings] = useState<LegacyComponentMapping[]>([])
  const [catModal, setCatModal] = useState<{ mode: 'add' | 'rename' | 'weight'; categoryId?: string; name: string; weight: string } | null>(null)
  const [catDelete, setCatDelete] = useState<{ id: string; name: string; scoreCount: number } | null>(null)
  const [editDetailsOpen, setEditDetailsOpen] = useState(false)
  const [detailsForm, setDetailsForm] = useState<{ name: string; units: string; excludeFromGWA: boolean }>({ name: '', units: '3', excludeFromGWA: false })

  const prediction = useMemo(() => subject && subject.gradingModel !== 'period-v2' ? calculateSubjectPrediction(subject.components) : null, [subject])
  const predValue = prediction?.ok ? prediction.value : null
  const periodOverall = useMemo(() => subject?.gradingModel === 'period-v2' ? calculateOverallSubjectGrade(subject.gradingPeriods ?? []) : null, [subject])
  const activePeriod = subject?.gradingModel === 'period-v2' ? ((subject.gradingPeriods ?? []).find((p) => p.id === periodId) ?? (subject.gradingPeriods ?? [])[0]) : null
  const activePeriodCalc = activePeriod ? calculatePeriodGrade(activePeriod) : null

  if (loading) return <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading subject.</p></Card>
  if (error) return <EmptyState title="Could not load subject" message={error} action={<Button onClick={() => void refresh()}>Retry</Button>} />
  if (invalidIssues.length > 0) return <EmptyState title="Stored subject data is invalid" message={`This record was left unchanged for recovery. Issues: ${invalidIssues.join(' ')}`} action={<Button onClick={() => navigate('/subjects')}>Back to subjects</Button>} />
  if (notFound || !subject) return <EmptyState title="Subject not found" message="This subject isn't available in local data." action={<Button onClick={() => navigate('/subjects')}>Back to subjects</Button>} />
  const subj = subject

  function openEdit() {
    if (subj.gradingModel === 'period-v2') {
      setDetailsForm({ name: subj.name, units: String(subj.units), excludeFromGWA: !!subj.excludeFromGWA })
      setEditDetailsOpen(true)
      return
    }
    setSubjectForm({ name: subj.name, units: String(subj.units), excludeFromGWA: !!subj.excludeFromGWA, components: toComponentForms(subj) }); setEditOpen(true)
  }
  function updateComponent(idv: string, patch: Partial<ComponentForm>) { setSubjectForm((f) => f ? { ...f, components: f.components.map((c) => c.id === idv ? { ...c, ...patch } : c) } : f) }
  function addComponent() { setSubjectForm((f) => f ? { ...f, components: [...f.components, { id: newId('comp'), name: '', weight: '0', dropLowest: '' }] } : f) }
  function removeComponentDraft(idv: string) { setSubjectForm((f) => f ? { ...f, components: f.components.filter((c) => c.id !== idv) } : f); setComponentToRemove(null) }
  async function saveSubjectEdit() {
    if (!subjectForm || saving) return
    const name = subjectForm.name.trim(); const units = Number(subjectForm.units)
    if (!name || !Number.isFinite(units) || units <= 0) { setNotice('Please enter a subject name and valid units (greater than 0).'); return }
    const parsed = parseComponentForms(subjectForm.components, subj)
    if (parsed.components.length === 0) { setNotice('Add at least one grading component.'); return }
    if (parsed.issues.length > 0) { setNotice(parsed.issues[0]); return }
    const weightValidation = getWeightValidation(parsed.components)
    if (!weightValidation.valid) { setNotice(weightValidation.missing > 0 ? `Total weight is ${weightValidation.total}%. Add ${weightValidation.missing}% to reach 100%.` : `Total weight is ${weightValidation.total}%. Remove ${weightValidation.excessive}% to reach 100%.`); return }
    setSaving(true); try { const result = await update({ name, units, excludeFromGWA: subjectForm.excludeFromGWA, components: parsed.components }); if (!result.ok) { setNotice(result.message); return } setNotice('Subject updated.'); setEditOpen(false) } finally { setSaving(false) }
  }
  function openAddScore(componentId: string) { setScoreModal({ ...emptyScore, componentId }) }
  function openEditScore(componentId: string, score: Score) { setScoreModal({ componentId, scoreId: score.id, label: score.label, score: score.score === null ? '' : String(score.score), maxScore: String(score.maxScore), date: score.date ?? '', notRecorded: score.score === null }) }
  async function saveScore() {
    if (!scoreModal || saving) return
    const label = scoreModal.label.trim(); const maxScore = Number(scoreModal.maxScore); const scoreVal = scoreModal.notRecorded ? null : (scoreModal.score.trim() === '' ? NaN : Number(scoreModal.score))
    const candidate: Score = { id: scoreModal.scoreId ?? newId('score'), label, score: scoreVal, maxScore, ...(scoreModal.date ? { date: scoreModal.date } : {}) }
    const issues = validateScoreEntry(candidate); if (!label) { setNotice('Score label is required.'); return } if (issues.length > 0) { setNotice(issues[0].message); return }
    setSaving(true); try { const result = await saveScoreRecord(scoreModal.componentId, { id: scoreModal.scoreId, label, score: scoreVal, maxScore, date: scoreModal.date || undefined }); if (!result.ok) { setNotice(result.message); return } setNotice(scoreModal.scoreId ? 'Score updated.' : 'Score added.'); setScoreModal(null) } finally { setSaving(false) }
  }
  async function confirmDeleteScore() { if (!deleteScore || saving) return; setSaving(true); try { const result = await removeScore(deleteScore.componentId, deleteScore.scoreId); if (!result.ok) { setNotice(result.message); return } setNotice('Score removed.'); setDeleteScore(null) } finally { setSaving(false) } }
  async function confirmDeleteSubject() { if (saving) return; setSaving(true); try { await deleteSubject(subj.id); setDeleteSubjectOpen(false); navigate('/subjects') } catch (e) { setNotice(e instanceof Error ? e.message : 'Failed to delete subject.') } finally { setSaving(false) } }
  const editWeightValidation = subjectForm ? getWeightValidation(parseComponentForms(subjectForm.components, subj).components) : null

  async function saveExam() {
    if (!examModal || subj.gradingModel !== 'period-v2' || saving) return
    const maxScore = Number(examModal.maxScore); const scoreVal = examModal.notRecorded ? null : (examModal.score.trim() === '' ? NaN : Number(examModal.score))
    setSaving(true); try { const result = await saveMajorExamScore(subj, examModal.periodId, { score: scoreVal, maxScore }); if (!result.ok) { setNotice(result.message); return } setNotice('Major exam saved.'); setExamModal(null); await refresh() } finally { setSaving(false) }
  }
  async function saveCatScore() {
    if (!catScoreModal || subj.gradingModel !== 'period-v2' || saving) return
    const label = catScoreModal.label.trim(); const maxScore = Number(catScoreModal.maxScore); const scoreVal = catScoreModal.notRecorded ? null : (catScoreModal.score.trim() === '' ? NaN : Number(catScoreModal.score))
    if (!label) { setNotice('Score label is required.'); return }
    setSaving(true); try { const result = await savePeriodCategoryScore(subj, catScoreModal.periodId, catScoreModal.componentId, { id: catScoreModal.scoreId, label, score: scoreVal, maxScore, date: catScoreModal.date || undefined }); if (!result.ok) { setNotice(result.message); return } setNotice('Score saved.'); setCatScoreModal(null); await refresh() } finally { setSaving(false) }
  }
  async function removeCatScore(period: GradingPeriodId, categoryId: string, scoreId: string) {
    if (subj.gradingModel !== 'period-v2' || saving) return
    setSaving(true); try { const result = await deletePeriodCategoryScore(subj, period, categoryId, scoreId); if (!result.ok) { setNotice(result.message); return } setNotice('Score removed.'); await refresh() } finally { setSaving(false) }
  }
  function openMigrate() { if (subj.gradingModel !== 'legacy-v1') return; setMappings(subj.components.map((c) => ({ componentId: c.id, destination: { type: 'unmapped' as const } }))); setMigrateOpen(true) }
  async function confirmMigrate() {
    if (subj.gradingModel !== 'legacy-v1' || saving) return
    setSaving(true)
    try { const result = await migrateLegacySubjectToPeriodV2(subj, mappings); if (!result.ok) { setNotice(result.message); return } setNotice('Migrated to period grading. Legacy source was preserved.'); setMigrateOpen(false); await refresh() } finally { setSaving(false) }
  }
  async function mutatePeriodCategories(mutator: (p: any) => any) {
    if (subj.gradingModel !== 'period-v2' || !activePeriod || saving) return
    const next = (subj.gradingPeriods ?? []).map((p) => p.id !== activePeriod.id ? p : mutator(p))
    setSaving(true); try { const r = await updatePeriodV2Subject(subj, { name: subj.name, units: subj.units, excludeFromGWA: !!subj.excludeFromGWA, gradingPeriods: next }); if (!r.ok) { setNotice(r.message); return } await refresh() } finally { setSaving(false) }
  }
  function openAddCategory() { setCatModal({ mode: 'add', name: '', weight: '0' }) }
  function openRenameCategory(catId: string, current: string) { setCatModal({ mode: 'rename', categoryId: catId, name: current, weight: '' }) }
  function openEditCategoryWeight(catId: string, current: number) { setCatModal({ mode: 'weight', categoryId: catId, name: '', weight: String(current) }) }
  function openRemoveCategory(catId: string) { const cat = activePeriod?.classStandingCategories.find((c) => c.id === catId); if (!cat) return; setCatDelete({ id: catId, name: cat.name, scoreCount: cat.scores.length }) }

  async function saveCategoryModal() {
    if (!catModal || saving) return
    if (catModal.mode === 'add') {
      const name = catModal.name.trim(); const weight = Number(catModal.weight)
      if (!name) { setNotice('Category name is required.'); return }
      if (!Number.isFinite(weight) || weight < 0) { setNotice('Weight must be a non-negative number.'); return }
      await mutatePeriodCategories((p: any) => ({ ...p, classStandingCategories: [...p.classStandingCategories, { id: newId('cat'), name, weight, scores: [] }] }))
      setCatModal(null); return
    }
    if (catModal.mode === 'rename' && catModal.categoryId) {
      const name = catModal.name.trim(); if (!name) { setNotice('Category name is required.'); return }
      await mutatePeriodCategories((p: any) => ({ ...p, classStandingCategories: p.classStandingCategories.map((c: any) => c.id === catModal.categoryId ? { ...c, name } : c) }))
      setCatModal(null); return
    }
    if (catModal.mode === 'weight' && catModal.categoryId) {
      const weight = Number(catModal.weight); if (!Number.isFinite(weight) || weight < 0) { setNotice('Weight must be a non-negative number.'); return }
      await mutatePeriodCategories((p: any) => ({ ...p, classStandingCategories: p.classStandingCategories.map((c: any) => c.id === catModal.categoryId ? { ...c, weight } : c) }))
      setCatModal(null)
    }
  }

  async function confirmRemoveCategory() {
    if (!catDelete || saving) return
    await mutatePeriodCategories((p: any) => ({ ...p, classStandingCategories: p.classStandingCategories.filter((c: any) => c.id !== catDelete.id) }))
    setCatDelete(null)
  }

  async function savePeriodDetails() {
    if (subj.gradingModel !== 'period-v2' || saving) return
    const name = detailsForm.name.trim(); const units = Number(detailsForm.units)
    if (!name || !Number.isFinite(units) || units <= 0) { setNotice('Enter a subject name and valid units (greater than 0).'); return }
    setSaving(true)
    try {
      const r = await updatePeriodV2Subject(subj, { name, units, excludeFromGWA: detailsForm.excludeFromGWA, gradingPeriods: subj.gradingPeriods ?? [] })
      if (!r.ok) { setNotice(r.message); return }
      setNotice('Subject details updated.')
      setEditDetailsOpen(false)
      await refresh()
    } finally { setSaving(false) }
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Link to="/subjects" className="btn btn-ghost" style={{ paddingLeft: 0, marginBottom: 8 }}><ArrowLeft size={16} /> Back to subjects</Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div>
            <div className="eyebrow">{subj.units} units {subj.excludeFromGWA ? '• Excluded from GWA' : '• Included in GWA'} • {subj.gradingModel === 'period-v2' ? 'Period grading' : 'Legacy grading'}</div>
            <h1 className="page-title">{subj.name}</h1>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>{subj.gradingModel === 'period-v2' ? 'Each period: 60% Class Standing + 40% Major Exam. Overall 20/30/50 after all periods are complete.' : 'Legacy flat components. Grades stay unchanged until you migrate.'}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {subj.gradingModel === 'legacy-v1' ? <Button variant="secondary" onClick={openMigrate}>Migrate to period grading</Button> : null}
            <Button variant="secondary" onClick={openEdit}><Pencil size={16} /> Edit subject</Button>
            <Button variant="secondary" onClick={() => navigate(`/subjects/${subj.id}/simulator`)}><FlaskConical size={16} /> Open simulator</Button>
            <Button variant="danger" onClick={() => setDeleteSubjectOpen(true)}><Trash2 size={16} /> Delete subject</Button>
          </div>
        </div>
      </div>
      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}

      {subj.gradingModel === 'period-v2' && periodOverall ? (
        <>
          <Card style={{ padding: 20, marginBottom: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
              <div><div className="muted" style={{ fontSize: 13 }}>Overall (20/30/50)</div><div style={{ fontSize: 36, fontWeight: 800, marginTop: 6, color: 'var(--color-accent-soft)' }}>{periodOverall.overall === null ? 'Unavailable' : formatGrade(periodOverall.overall)}</div><div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{periodOverall.overall === null ? 'Complete Prelim, Midterm, and Final to show overall.' : 'All periods complete.'}</div></div>
              {periodOverall.periods.map((p) => <div key={p.periodId}><div className="muted" style={{ fontSize: 13 }}>{p.label} ({p.periodId === 'prelim' ? 20 : p.periodId === 'midterm' ? 30 : 50}%)</div><div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>{p.periodGrade === null ? 'Incomplete' : formatGrade(p.periodGrade)}</div></div>)}
            </div>
          </Card>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>{(['prelim','midterm','final'] as GradingPeriodId[]).map((pid) => <Button key={pid} variant={pid === periodId ? 'primary' : 'secondary'} size="sm" onClick={() => setPeriodId(pid)}>{PERIOD_LABELS[pid]}</Button>)}</div>
          {activePeriod && activePeriodCalc ? (
            <div style={{ display: 'grid', gap: 16 }}>
              <Card style={{ padding: 20 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: 14 }}>
                  <div><div className="muted" style={{ fontSize: 13 }}>Period grade</div><div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{activePeriodCalc.periodGrade === null ? 'Incomplete' : formatGrade(activePeriodCalc.periodGrade)}</div></div>
                  <div><div className="muted" style={{ fontSize: 13 }}>Class Standing (60%)</div><div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>{activePeriodCalc.classStanding === null ? '—' : formatGrade(activePeriodCalc.classStanding)}</div></div>
                  <div><div className="muted" style={{ fontSize: 13 }}>Major Exam (40%)</div><div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>{activePeriodCalc.majorExamPercent === null ? '—' : formatGrade(activePeriodCalc.majorExamPercent)}</div></div>
                  <div><div className="muted" style={{ fontSize: 13 }}>CS weight total</div><div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>{formatPercentWhole(activePeriodCalc.classStandingWeightTotal)}%</div></div>
                </div>
                {activePeriodCalc.issues.length > 0 ? <p style={{ margin: '12px 0 0', fontSize: 13, color: '#f6d58a' }}>{activePeriodCalc.issues[0].message}</p> : <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>Category weights must total 100% of Class Standing.</p>}
              </Card>
              <Card style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
                  <div><h3 style={{ margin: 0, fontSize: 18 }}>Major Exam (fixed 40%)</h3><p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Separate from Class Standing.</p></div>
                  <Button variant="secondary" size="sm" onClick={() => setExamModal({ periodId: activePeriod.id, score: activePeriod.majorExam.score === null ? '' : String(activePeriod.majorExam.score), maxScore: String(activePeriod.majorExam.maxScore), notRecorded: activePeriod.majorExam.score === null })}><Pencil size={14} /> Edit exam</Button>
                </div>
                <div style={{ fontSize: 14 }}><strong>Score:</strong> {scoreText(activePeriod.majorExam.score, activePeriod.majorExam.maxScore)} {activePeriod.majorExam.score === null ? <span className="muted">(missing)</span> : null}</div>
              </Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><SectionHeader title="Class Standing (60%)" subtitle="Category weights must total 100% of Class Standing." /><Button variant="secondary" size="sm" onClick={openAddCategory}><Plus size={14} aria-hidden="true" /> Add category</Button></div>
              {activePeriod.classStandingCategories.length === 0 ? <EmptyState title="No class standing categories" message="Add categories and set weights totaling 100% of Class Standing." /> : null}
              {activePeriod.classStandingCategories.map((c) => {
                const compResult = calculateComponentPercent({ id: c.id, name: c.name, weight: c.weight, dropLowest: c.dropLowest, scores: c.scores })
                const drop = applyDropLowest(c.scores, c.dropLowest)
                return (
                  <Card key={c.id} style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 14 }}>
                      <div><div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{c.name}</h3><span className="badge">{c.weight}% of CS</span><span className="badge" style={{ background: 'rgba(139,92,246,0.12)', color: 'var(--color-accent-soft)' }}>Grade: {formatGrade(compResult.ok ? compResult.value.percent : null)}</span></div><p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>{compResult.ok ? `${compResult.value.recordedCount} recorded • ${compResult.value.droppedCount} dropped` : compResult.issues[0]?.message}</p></div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Button variant="secondary" size="sm" onClick={() => openRenameCategory(c.id, c.name)}>Rename</Button>
                        <Button variant="secondary" size="sm" onClick={() => openEditCategoryWeight(c.id, c.weight)}>Edit weight</Button>
                        <Button variant="secondary" size="sm" onClick={() => setCatScoreModal({ ...emptyScore, componentId: c.id, periodId: activePeriod.id })}><Plus size={14} aria-hidden="true" /> Add score</Button>
                        <Button variant="danger" size="sm" onClick={() => openRemoveCategory(c.id)}>Remove category</Button>
                      </div>
                    </div>
                    {c.scores.length === 0 ? <div style={{ padding: 16, border: '1px dashed var(--color-border)', borderRadius: 12, color: 'var(--color-text-secondary)', fontSize: 14 }}>No scores yet.</div> : (
                      <div style={{ display: 'flex', flexDirection: 'column' }}>{c.scores.map((sc, i) => { const isDropped = drop.dropped.some((d) => d.id === sc.id); return (
                        <div key={sc.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: i === c.scores.length - 1 ? 'none' : '1px solid var(--color-border)', alignItems: 'center', flexWrap: 'wrap', opacity: isDropped ? 0.75 : 1 }}>
                          <div style={{ minWidth: 180 }}><div style={{ fontSize: 14, fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span>{sc.label}</span>{isDropped ? <span className="badge">Dropped</span> : null}{sc.score === null ? <span className="badge">Missing</span> : null}</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{formatDate(sc.date)}</div></div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}><div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 14, fontWeight: 600 }}>{scoreText(sc.score, sc.maxScore)}</div><button className="btn btn-ghost btn-sm" aria-label={`Edit ${sc.label}`} title="Edit score" onClick={() => setCatScoreModal({ componentId: c.id, periodId: activePeriod.id, scoreId: sc.id, label: sc.label, score: sc.score === null ? '' : String(sc.score), maxScore: String(sc.maxScore), date: sc.date ?? '', notRecorded: sc.score === null })}><Pencil size={14} aria-hidden="true" /> Edit</button><button className="btn btn-ghost btn-sm" aria-label={`Delete ${sc.label}`} title="Delete score" onClick={() => void removeCatScore(activePeriod.id, c.id, sc.id)} style={{ color: '#ffb4b4' }}><Trash2 size={14} aria-hidden="true" /> Delete</button></div>
                        </div>) })}</div>)}
                  </Card>
                )
              })}
            </div>
          ) : null}
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
          <Card style={{ gridColumn: 'span 12', padding: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, alignItems: 'end' }}>
              <div><div className="muted" style={{ fontSize: 13 }}>Current grade</div><div style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{predValue ? formatGrade(predValue.current) : '-'}</div></div>
              <div><div className="muted" style={{ fontSize: 13 }}>Completion</div><div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{predValue ? `${formatPercentWhole(predValue.progress)}%` : '-'}</div><div style={{ marginTop: 10 }}><ProgressBar value={predValue?.progress ?? 0} label="Completion" /></div></div>
              <div><div className="muted" style={{ fontSize: 13 }}>Remaining weight</div><div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{predValue ? `${formatPercentWhole(predValue.remainingWeight)}%` : '-'}</div></div>
              <div><div className="muted" style={{ fontSize: 13 }}>Grading status</div><div style={{ fontSize: 14, fontWeight: 600, marginTop: 10, color: 'var(--color-text-secondary)' }}>{predValue?.current === null ? 'No recorded grades yet' : predValue && predValue.remainingWeight > 0.000001 ? 'In progress' : 'All weighted work recorded'}</div></div>
            </div>
            {!prediction?.ok ? <p style={{ margin: '14px 0 0', fontSize: 13, color: '#f6d58a' }}>This subject cannot be calculated yet: {prediction?.issues[0]?.message ?? 'Invalid grading setup.'}</p> : null}
          </Card>
          <div style={{ gridColumn: 'span 12', display: 'grid', gap: 16 }}>
            <SectionHeader title="Grading components" subtitle="Legacy flat components. Use migration to switch to period grading." />
            {subj.components.map((c) => { const compResult = calculateComponentPercent(c); const drop = applyDropLowest(c.scores, c.dropLowest); const percent = compResult.ok ? compResult.value.percent : null; return (
              <Card key={c.id} style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 14 }}>
                  <div><div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{c.name}</h3><span className="badge">{c.weight}% weight</span><span className="badge" style={{ background: 'rgba(139,92,246,0.12)', color: 'var(--color-accent-soft)' }}>Grade: {formatGrade(percent)}</span></div><p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>{compResult.ok ? `${compResult.value.recordedCount} recorded • ${compResult.value.droppedCount} dropped from calculation` : compResult.issues[0]?.message}</p></div>
                  <Button variant="secondary" size="sm" onClick={() => openAddScore(c.id)}><Plus size={14} /> Add score</Button>
                </div>
                {c.scores.length === 0 ? <div style={{ padding: 16, border: '1px dashed var(--color-border)', borderRadius: 12, color: 'var(--color-text-secondary)', fontSize: 14 }}>No scores yet.</div> : (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>{c.scores.map((sc, i) => { const isDropped = drop.dropped.some((d) => d.id === sc.id); return (
                    <div key={sc.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: i === c.scores.length - 1 ? 'none' : '1px solid var(--color-border)', alignItems: 'center', flexWrap: 'wrap', opacity: isDropped ? 0.75 : 1 }}>
                      <div style={{ minWidth: 180 }}><div style={{ fontSize: 14, fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span>{sc.label}</span>{isDropped ? <span className="badge">Dropped</span> : null}{sc.score === null ? <span className="badge">Missing</span> : null}</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{formatDate(sc.date)}</div></div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}><div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 14, fontWeight: 600 }}>{scoreText(sc.score, sc.maxScore)}</div><button className="btn btn-ghost btn-sm" aria-label={`Edit ${sc.label}`} title="Edit score" onClick={() => openEditScore(c.id, sc)}><Pencil size={14} aria-hidden="true" /> Edit</button><button className="btn btn-ghost btn-sm" aria-label={`Delete ${sc.label}`} title="Delete score" onClick={() => setDeleteScore({ componentId: c.id, scoreId: sc.id, label: sc.label })} style={{ color: '#ffb4b4' }}><Trash2 size={14} aria-hidden="true" /> Delete</button></div>
                    </div>) })}</div>)}
              </Card>) })}
          </div>
        </div>
      )}

      <Modal open={!!subjectForm && editOpen} title="Edit subject" description="Update subject details and grading components. Weights must total 100% before saving." onClose={() => !saving && setEditOpen(false)} footer={<><Button variant="ghost" onClick={() => setEditOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void saveSubjectEdit()} disabled={saving}>{saving ? 'Saving.' : 'Save changes'}</Button></>}>
        {subjectForm ? (<>
          <Field label="Subject name" htmlFor="edit-sub-name"><Input id="edit-sub-name" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} /></Field>
          <Field label="Units" htmlFor="edit-sub-units" hint="Number of academic units (greater than 0)."><Input id="edit-sub-units" type="number" min={1} step={1} aria-describedby="edit-sub-units-hint" value={subjectForm.units} onChange={(e) => setSubjectForm({ ...subjectForm, units: e.target.value })} /></Field>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}><input type="checkbox" checked={subjectForm.excludeFromGWA} onChange={(e) => setSubjectForm({ ...subjectForm, excludeFromGWA: e.target.checked })} /> Exclude this subject from GWA</label>
          <div style={{ marginTop: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><div><div style={{ fontSize: 14, fontWeight: 700 }}>Grading components</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Weights must total 100%.</div></div><Button variant="secondary" size="sm" onClick={addComponent}><Plus size={14} /> Add component</Button></div>
          <div style={{ display: 'grid', gap: 10 }}>{subjectForm.components.map((c, idx) => (<div key={c.id} className="card-muted" style={{ padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}><div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Component {idx + 1}</div><button className="btn btn-ghost btn-sm" onClick={() => setComponentToRemove(c.id)}><X size={14} /> Remove</button></div><div className="component-editor-grid"><div><label className="label" htmlFor={`ec-name-${c.id}`}>Name</label><Input id={`ec-name-${c.id}`} value={c.name} onChange={(e) => updateComponent(c.id, { name: e.target.value })} /></div><div><label className="label" htmlFor={`ec-weight-${c.id}`}>Weight %</label><Input id={`ec-weight-${c.id}`} type="number" min={0} max={100} value={c.weight} onChange={(e) => updateComponent(c.id, { weight: e.target.value })} /></div><div><label className="label" htmlFor={`ec-drop-${c.id}`}>Drop lowest</label><Input id={`ec-drop-${c.id}`} type="number" min={0} step={1} value={c.dropLowest} onChange={(e) => updateComponent(c.id, { dropLowest: e.target.value })} placeholder="0" /></div></div></div>))}</div>
          {editWeightValidation ? <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}><span style={{ fontWeight: 600 }}>Total weight</span><span className="tnum" style={{ fontWeight: 700 }}>{editWeightValidation.total}%</span></div><div style={{ marginTop: 4, fontSize: 12, color: editWeightValidation.valid ? '#b7f0c9' : '#f6d58a' }}>{editWeightValidation.valid ? 'Valid.' : editWeightValidation.missing > 0 ? `Missing ${editWeightValidation.missing}%.` : `Excessive by ${editWeightValidation.excessive}%.`}</div></div> : null}
        </>) : null}
      </Modal>
      <Modal open={migrateOpen} title="Migrate to period grading" description="Copy selected legacy components into the new period structure. Legacy source remains preserved." onClose={() => !saving && setMigrateOpen(false)} footer={<><Button variant="ghost" onClick={() => setMigrateOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void confirmMigrate()} disabled={saving}>{saving ? 'Migrating.' : 'Confirm migration'}</Button></>}>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Each period = 60% Class Standing + 40% Major Exam. Overall = Prelim 20% + Midterm 30% + Final 50% (only when all periods complete). Mapping copies scores; original legacy records are not deleted. Category weights must total 100% of Class Standing per period.</p>
        <div style={{ display: 'grid', gap: 10 }}>{subj.components.map((c) => { const m = mappings.find((x) => x.componentId === c.id); const val = !m || m.destination.type === 'unmapped' ? 'unmapped' : m.destination.type === 'major-exam' ? `exam:${m.destination.periodId}` : `cs:${m.destination.periodId}`; return (
          <div key={c.id} className="card-muted" style={{ padding: 12 }}><div style={{ fontSize: 14, fontWeight: 600 }}>{c.name} <span className="muted" style={{ fontWeight: 400 }}>({c.weight}%, {c.scores.length} score(s))</span></div><label className="label" htmlFor={`map-${c.id}`} style={{ marginTop: 8 }}>Copy to</label><select id={`map-${c.id}`} className="input" value={val} onChange={(e) => { const v = e.target.value; const dest: LegacyComponentMapping['destination'] = v === 'unmapped' ? { type: 'unmapped' } : v.startsWith('exam:') ? { type: 'major-exam', periodId: v.split(':')[1] as GradingPeriodId } : { type: 'class-standing', periodId: v.split(':')[1] as GradingPeriodId }; setMappings((prev) => prev.map((x) => x.componentId === c.id ? { ...x, destination: dest } : x)) }}><option value="unmapped">Leave unmapped (keep in legacy source)</option><option value="cs:prelim">Prelim Class Standing (copy)</option><option value="cs:midterm">Midterm Class Standing (copy)</option><option value="cs:final">Final Class Standing (copy)</option><option value="exam:prelim">Prelim Major Exam (single-score only)</option><option value="exam:midterm">Midterm Major Exam (single-score only)</option><option value="exam:final">Final Major Exam (single-score only)</option></select></div>) })}</div>
      </Modal>
      <Modal open={!!examModal} title="Edit Major Exam" description="Fixed 40% of the period grade." onClose={() => !saving && setExamModal(null)} footer={<><Button variant="ghost" onClick={() => setExamModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveExam()} disabled={saving}>{saving ? 'Saving.' : 'Save exam'}</Button></>}>
        {examModal ? (<><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><Field label="Score" htmlFor="exam-score"><Input id="exam-score" type="number" min={0} disabled={examModal.notRecorded} value={examModal.score} onChange={(e) => setExamModal({ ...examModal, score: e.target.value })} /></Field><Field label="Max score" htmlFor="exam-max"><Input id="exam-max" type="number" min={1} value={examModal.maxScore} onChange={(e) => setExamModal({ ...examModal, maxScore: e.target.value })} /></Field></div><label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}><input type="checkbox" checked={examModal.notRecorded} onChange={(e) => setExamModal({ ...examModal, notRecorded: e.target.checked })} /> Not recorded yet (missing, not zero)</label></>) : null}
      </Modal>
      <Modal open={!!catScoreModal} title={catScoreModal?.scoreId ? 'Edit score' : 'Add score'} description="Saved locally on this device." onClose={() => !saving && setCatScoreModal(null)} footer={<><Button variant="ghost" onClick={() => setCatScoreModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveCatScore()} disabled={saving}>{saving ? 'Saving.' : 'Save score'}</Button></>}>
        {catScoreModal ? (<><Field label="Label" htmlFor="cat-score-label"><Input id="cat-score-label" value={catScoreModal.label} onChange={(e) => setCatScoreModal({ ...catScoreModal, label: e.target.value })} placeholder="e.g. Quiz 1" /></Field><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><Field label="Score" htmlFor="cat-score-value" hint={catScoreModal.notRecorded ? 'Marked as not recorded (null).' : 'Use 0 for an actual zero score.'}><Input id="cat-score-value" type="number" min={0} disabled={catScoreModal.notRecorded} value={catScoreModal.score} onChange={(e) => setCatScoreModal({ ...catScoreModal, score: e.target.value })} /></Field><Field label="Max score" htmlFor="cat-score-max"><Input id="cat-score-max" type="number" min={1} value={catScoreModal.maxScore} onChange={(e) => setCatScoreModal({ ...catScoreModal, maxScore: e.target.value })} /></Field></div><label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}><input type="checkbox" checked={catScoreModal.notRecorded} onChange={(e) => setCatScoreModal({ ...catScoreModal, notRecorded: e.target.checked })} /> Not recorded yet (missing score, not zero)</label><Field label="Date (optional)" htmlFor="cat-score-date"><Input id="cat-score-date" type="date" value={catScoreModal.date} onChange={(e) => setCatScoreModal({ ...catScoreModal, date: e.target.value })} /></Field></>) : null}
      </Modal>
      <Modal open={!!componentToRemove} title="Remove component?" description="Remove this grading component from the subject draft?" onClose={() => setComponentToRemove(null)} footer={<><Button variant="ghost" onClick={() => setComponentToRemove(null)}>Cancel</Button><Button variant="danger" onClick={() => componentToRemove && removeComponentDraft(componentToRemove)}>Remove component</Button></>}><p className="muted" style={{ margin: 0, fontSize: 14 }}>Draft only until saved.</p></Modal>
      <Modal open={!!scoreModal} title={scoreModal?.scoreId ? 'Edit score' : 'Add score'} description={`${subj.name} - saved locally on this device.`} onClose={() => !saving && setScoreModal(null)} footer={<><Button variant="ghost" onClick={() => setScoreModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveScore()} disabled={saving}>{saving ? 'Saving.' : 'Save score'}</Button></>}>
        {scoreModal ? (<><Field label="Label" htmlFor="score-label"><Input id="score-label" value={scoreModal.label} onChange={(e) => setScoreModal({ ...scoreModal, label: e.target.value })} placeholder="e.g. Quiz 1" /></Field><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><Field label="Score" htmlFor="score-value" hint={scoreModal.notRecorded ? 'Marked as not recorded (null).' : 'Use 0 for an actual zero score.'}><Input id="score-value" type="number" min={0} disabled={scoreModal.notRecorded} value={scoreModal.score} onChange={(e) => setScoreModal({ ...scoreModal, score: e.target.value })} placeholder="e.g. 18" /></Field><Field label="Max score" htmlFor="score-max"><Input id="score-max" type="number" min={1} value={scoreModal.maxScore} onChange={(e) => setScoreModal({ ...scoreModal, maxScore: e.target.value })} /></Field></div><label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}><input type="checkbox" checked={scoreModal.notRecorded} onChange={(e) => setScoreModal({ ...scoreModal, notRecorded: e.target.checked })} /> Not recorded yet (missing score, not zero)</label><Field label="Date (optional)" htmlFor="score-date"><Input id="score-date" type="date" value={scoreModal.date} onChange={(e) => setScoreModal({ ...scoreModal, date: e.target.value })} /></Field></>) : null}
      </Modal>
      <Modal open={!!deleteScore} title="Delete score?" description={deleteScore ? `Delete "${deleteScore.label}"?` : ''} onClose={() => !saving && setDeleteScore(null)} footer={<><Button variant="ghost" onClick={() => setDeleteScore(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDeleteScore()} disabled={saving}>{saving ? 'Deleting.' : 'Delete score'}</Button></>}><p className="muted" style={{ margin: 0, fontSize: 14 }}>This action cannot be undone.</p></Modal>
      <Modal open={deleteSubjectOpen} title="Delete subject?" description={`Delete "${subj.name}"?`} onClose={() => !saving && setDeleteSubjectOpen(false)} footer={<><Button variant="ghost" onClick={() => setDeleteSubjectOpen(false)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDeleteSubject()} disabled={saving}>{saving ? 'Deleting…' : 'Delete subject'}</Button></>}><p className="muted" style={{ margin: 0, fontSize: 14 }}>This removes the subject and its scores from this device.</p></Modal>

      <Modal open={!!catModal} title={catModal?.mode === 'add' ? 'Add category' : catModal?.mode === 'rename' ? 'Rename category' : 'Edit category weight'} description={catModal?.mode === 'weight' ? 'Set the category weight as a percent of Class Standing.' : undefined} onClose={() => !saving && setCatModal(null)} footer={<><Button variant="ghost" onClick={() => setCatModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveCategoryModal()} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button></>}>
        {catModal?.mode !== 'weight' ? <Field label="Category name" htmlFor="cat-name"><Input id="cat-name" value={catModal?.name ?? ''} onChange={(e) => setCatModal((m) => m ? { ...m, name: e.target.value } : m)} placeholder="e.g. Quizzes" /></Field> : null}
        {catModal?.mode !== 'rename' ? <Field label={catModal?.mode === 'weight' ? 'Weight (% of Class Standing)' : 'Starting weight (%)'} htmlFor="cat-weight" hint="Category weights in this period must total 100%."><Input id="cat-weight" type="number" min={0} max={100} value={catModal?.weight ?? ''} onChange={(e) => setCatModal((m) => m ? { ...m, weight: e.target.value } : m)} /></Field> : null}
      </Modal>

      <Modal open={!!catDelete} title="Remove category?" description={catDelete ? `Remove "${catDelete.name}" from this period?` : ''} onClose={() => !saving && setCatDelete(null)} footer={<><Button variant="ghost" onClick={() => setCatDelete(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmRemoveCategory()} disabled={saving}>{saving ? 'Removing…' : 'Remove category'}</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>{catDelete && catDelete.scoreCount > 0 ? `This category has ${catDelete.scoreCount} score(s). Removing it will remove those scores from this period setup.` : 'This category has no scores.'}</p>
      </Modal>

      <Modal open={editDetailsOpen && subj.gradingModel === 'period-v2'} title="Edit subject details" description="Update name, units, or GWA inclusion. Grading periods and scores stay unchanged." onClose={() => !saving && setEditDetailsOpen(false)} footer={<><Button variant="ghost" onClick={() => setEditDetailsOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void savePeriodDetails()} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button></>}>
        <Field label="Subject name" htmlFor="pd-name"><Input id="pd-name" value={detailsForm.name} onChange={(e) => setDetailsForm({ ...detailsForm, name: e.target.value })} /></Field>
        <Field label="Units" htmlFor="pd-units"><Input id="pd-units" type="number" min={1} step={1} value={detailsForm.units} onChange={(e) => setDetailsForm({ ...detailsForm, units: e.target.value })} /></Field>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-text-secondary)' }}><input type="checkbox" checked={detailsForm.excludeFromGWA} onChange={(e) => setDetailsForm({ ...detailsForm, excludeFromGWA: e.target.checked })} /> Exclude this subject from GWA</label>
      </Modal>
    </div>
  )
}

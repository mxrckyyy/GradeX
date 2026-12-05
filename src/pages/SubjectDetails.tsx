import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Pencil, Trash2, FlaskConical, X } from 'lucide-react'
import type { GradeComponent, Score, Subject } from '../types'
import { Button, Card, EmptyState, Field, Input, Modal, ProgressBar, SectionHeader } from '../components/ui'
import { formatDate, scoreText } from '../lib/utils'
import { useSubject } from '../hooks/useSubject'
import { deleteSubject } from '../lib/subjects/subjectService'
import { applyDropLowest, calculateComponentPercent, calculateSubjectPrediction, formatGrade, formatPercentWhole, validateScoreEntry } from '../lib/grading'
import { getWeightValidation, newId } from '../lib/subjects/subjectService'

type ScoreForm = { componentId: string; scoreId?: string; label: string; score: string; maxScore: string; date: string; notRecorded: boolean }
const emptyScore: ScoreForm = { componentId: '', label: '', score: '', maxScore: '100', date: '', notRecorded: false }

type ComponentForm = { id: string; name: string; weight: string; dropLowest: string }
type SubjectForm = { name: string; units: string; excludeFromGWA: boolean; components: ComponentForm[] }

function toComponentForms(subject: Subject): ComponentForm[] {
  return subject.components.map((c) => ({ id: c.id, name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' }))
}
function parseComponentForms(forms: ComponentForm[], existing?: Subject | null): { components: GradeComponent[]; issues: string[] } {
  const issues: string[] = []
  const components: GradeComponent[] = forms.map((c, i) => {
    const name = c.name.trim()
    if (!name) issues.push(`Component ${i + 1} name is required.`)
    const weight = c.weight.trim() === '' ? NaN : Number(c.weight)
    if (!Number.isFinite(weight)) issues.push(`Component ${i + 1} weight must be a number.`)
    let dropLowest: number | undefined = undefined
    if (c.dropLowest.trim() !== '') {
      const raw = Number(c.dropLowest)
      if (!Number.isInteger(raw) || raw < 0) issues.push(`Component ${i + 1} drop-lowest must be a non-negative integer.`)
      else dropLowest = raw
    }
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

  const prediction = useMemo(() => subject ? calculateSubjectPrediction(subject.components) : null, [subject])
  const predValue = prediction?.ok ? prediction.value : null

  if (loading) return <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading subject…</p></Card>
  if (error) return <EmptyState title="Could not load subject" message={error} action={<Button onClick={() => void refresh()}>Retry</Button>} />
  if (invalidIssues.length > 0) return <EmptyState title="Stored subject data is invalid" message={`This record was left unchanged for recovery. Issues: ${invalidIssues.join(' ')}`} action={<Button onClick={() => navigate('/subjects')}>Back to subjects</Button>} />
  if (notFound || !subject) return <EmptyState title="Subject not found" message="This subject isn't available in local data." action={<Button onClick={() => navigate('/subjects')}>Back to subjects</Button>} />
  const subj = subject

  function openEdit() {
    setSubjectForm({ name: subj.name, units: String(subj.units), excludeFromGWA: !!subj.excludeFromGWA, components: toComponentForms(subj) })
    setEditOpen(true)
  }
  function updateComponent(id: string, patch: Partial<ComponentForm>) {
    setSubjectForm((f) => f ? { ...f, components: f.components.map((c) => c.id === id ? { ...c, ...patch } : c) } : f)
  }
  function addComponent() {
    setSubjectForm((f) => f ? { ...f, components: [...f.components, { id: newId('comp'), name: '', weight: '0', dropLowest: '' }] } : f)
  }
  function removeComponentDraft(id: string) {
    setSubjectForm((f) => f ? { ...f, components: f.components.filter((c) => c.id !== id) } : f)
    setComponentToRemove(null)
  }

  async function saveSubjectEdit() {
    if (!subjectForm || saving) return
    const name = subjectForm.name.trim()
    const units = Number(subjectForm.units)
    if (!name || !Number.isFinite(units) || units <= 0) { setNotice('Please enter a subject name and valid units (greater than 0).'); return }
    const parsed = parseComponentForms(subjectForm.components, subj)
    if (parsed.components.length === 0) { setNotice('Add at least one grading component.'); return }
    if (parsed.issues.length > 0) { setNotice(parsed.issues[0]); return }
    const weightValidation = getWeightValidation(parsed.components)
    if (!weightValidation.valid) {
      setNotice(weightValidation.missing > 0 ? `Total weight is ${weightValidation.total}%. Add ${weightValidation.missing}% to reach 100%.` : `Total weight is ${weightValidation.total}%. Remove ${weightValidation.excessive}% to reach 100%.`)
      return
    }
    setSaving(true)
    try {
      const result = await update({ name, units, excludeFromGWA: subjectForm.excludeFromGWA, components: parsed.components })
      if (!result.ok) { setNotice(result.message); return }
      setNotice('Subject updated.')
      setEditOpen(false)
    } finally { setSaving(false) }
  }

  function openAddScore(componentId: string) { setScoreModal({ ...emptyScore, componentId }) }
  function openEditScore(componentId: string, score: Score) {
    setScoreModal({ componentId, scoreId: score.id, label: score.label, score: score.score === null ? '' : String(score.score), maxScore: String(score.maxScore), date: score.date ?? '', notRecorded: score.score === null })
  }

  async function saveScore() {
    if (!scoreModal || saving) return
    const label = scoreModal.label.trim()
    const maxScore = Number(scoreModal.maxScore)
    const scoreVal = scoreModal.notRecorded ? null : (scoreModal.score.trim() === '' ? NaN : Number(scoreModal.score))
    const candidate: Score = { id: scoreModal.scoreId ?? newId('score'), label, score: scoreVal, maxScore, ...(scoreModal.date ? { date: scoreModal.date } : {}) }
    const issues = validateScoreEntry(candidate)
    if (!label) { setNotice('Score label is required.'); return }
    if (issues.length > 0) { setNotice(issues[0].message); return }
    setSaving(true)
    try {
      const result = await saveScoreRecord(scoreModal.componentId, { id: scoreModal.scoreId, label, score: scoreVal, maxScore, date: scoreModal.date || undefined })
      if (!result.ok) { setNotice(result.message); return }
      setNotice(scoreModal.scoreId ? 'Score updated.' : 'Score added.')
      setScoreModal(null)
    } finally { setSaving(false) }
  }

  async function confirmDeleteScore() {
    if (!deleteScore || saving) return
    setSaving(true)
    try {
      const result = await removeScore(deleteScore.componentId, deleteScore.scoreId)
      if (!result.ok) { setNotice(result.message); return }
      setNotice('Score removed.')
      setDeleteScore(null)
    } finally { setSaving(false) }
  }

  async function confirmDeleteSubject() {
    if (saving) return
    setSaving(true)
    try {
      await deleteSubject(subj.id)
      setDeleteSubjectOpen(false)
      navigate('/subjects')
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Failed to delete subject.')
    } finally { setSaving(false) }
  }

  const editWeightValidation = subjectForm ? getWeightValidation(parseComponentForms(subjectForm.components, subj).components) : null

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Link to="/subjects" className="btn btn-ghost" style={{ paddingLeft: 0, marginBottom: 8 }}><ArrowLeft size={16} /> Back to subjects</Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div>
            <div className="eyebrow">{subj.units} units {subj.excludeFromGWA ? '· Excluded from GWA' : '· Included in GWA'}</div>
            <h1 className="page-title">{subj.name}</h1>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Components, scores, and calculated grade overview.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={openEdit}><Pencil size={16} /> Edit subject</Button>
            <Button variant="secondary" onClick={() => navigate(`/subjects/${subj.id}/simulator`)}><FlaskConical size={16} /> Open simulator</Button>
            <Button variant="danger" onClick={() => setDeleteSubjectOpen(true)}><Trash2 size={16} /> Delete subject</Button>
          </div>
        </div>
      </div>

      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
        <Card style={{ gridColumn: 'span 12', padding: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, alignItems: 'end' }}>
            <div>
              <div className="muted" style={{ fontSize: 13 }}>Current grade</div>
              <div style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{predValue ? formatGrade(predValue.current) : '—'}</div>
            </div>
            <div>
              <div className="muted" style={{ fontSize: 13 }}>Completion</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{predValue ? `${formatPercentWhole(predValue.progress)}%` : '—'}</div>
              <div style={{ marginTop: 10 }}><ProgressBar value={predValue?.progress ?? 0} label="Completion" /></div>
            </div>
            <div>
              <div className="muted" style={{ fontSize: 13 }}>Remaining weight</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{predValue ? `${formatPercentWhole(predValue.remainingWeight)}%` : '—'}</div>
            </div>
            <div>
              <div className="muted" style={{ fontSize: 13 }}>Grading status</div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 10, color: 'var(--color-text-secondary)' }}>{predValue?.current === null ? 'No recorded grades yet' : predValue && predValue.remainingWeight > 0.000001 ? 'In progress' : 'All weighted work recorded'}</div>
            </div>
          </div>
          {!prediction?.ok ? <p style={{ margin: '14px 0 0', fontSize: 13, color: '#f6d58a' }}>This subject cannot be calculated yet: {prediction?.issues[0]?.message ?? 'Invalid grading setup.'}</p> : null}
        </Card>

        <div style={{ gridColumn: 'span 12', display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <SectionHeader title="Grading components" subtitle="Weights, recorded scores, missing scores, and drop-lowest calculation behavior." />
          </div>
          {subj.components.map((c) => {
            const compResult = calculateComponentPercent(c)
            const drop = applyDropLowest(c.scores, c.dropLowest)
            const percent = compResult.ok ? compResult.value.percent : null
            return (
              <Card key={c.id} style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 14 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{c.name}</h3>
                      <span className="badge">{c.weight}% weight</span>
                      {c.dropLowest ? <span className="badge" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--color-text-secondary)' }}>Drop lowest: {c.dropLowest}</span> : null}
                      <span className="badge" style={{ background: 'rgba(139,92,246,0.12)', color: 'var(--color-accent-soft)' }}>Grade: {formatGrade(percent)}</span>
                    </div>
                    <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                      {compResult.ok ? `${compResult.value.recordedCount} recorded · ${compResult.value.droppedCount} dropped from calculation` : `Invalid component setup: ${compResult.issues[0]?.message ?? 'Check inputs.'}`}
                      {' '}<strong style={{ color: 'var(--color-text-secondary)' }}>Not recorded</strong> is different from 0.
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => openAddScore(c.id)}><Plus size={14} /> Add score</Button>
                </div>

                {c.scores.length === 0 ? (
                  <div style={{ padding: 16, border: '1px dashed var(--color-border)', borderRadius: 12, color: 'var(--color-text-secondary)', fontSize: 14 }}>
                    No scores yet. Add your first score.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {c.scores.map((sc, i) => {
                      const isDropped = drop.dropped.some((d) => d.id === sc.id)
                      return (
                        <div key={sc.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: i === c.scores.length - 1 ? 'none' : '1px solid var(--color-border)', alignItems: 'center', flexWrap: 'wrap', opacity: isDropped ? 0.75 : 1 }}>
                          <div style={{ minWidth: 180 }}>
                            <div style={{ fontSize: 14, fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                              <span>{sc.label}</span>
                              {isDropped ? <span className="badge" style={{ background: 'rgba(251,191,36,0.12)', color: '#f6d58a' }}>Dropped</span> : null}
                              {sc.score === null ? <span className="badge" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--color-text-secondary)' }}>Missing</span> : null}
                            </div>
                            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{formatDate(sc.date)}</div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}>
                            <div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 14, fontWeight: 600, color: sc.score === null ? 'var(--color-text-muted)' : sc.score === 0 ? '#ffb4b4' : 'var(--color-text)' }}>
                              {scoreText(sc.score, sc.maxScore)}
                              {sc.score === null ? <span className="muted" style={{ fontWeight: 400 }}> (missing)</span> : null}
                              {sc.score === 0 ? <span style={{ color: '#ffb4b4', fontWeight: 400 }}> (zero)</span> : null}
                            </div>
                            <button className="btn btn-ghost btn-sm" aria-label={`Edit ${sc.label}`} onClick={() => openEditScore(c.id, sc)}><Pencil size={14} /></button>
                            <button className="btn btn-ghost btn-sm" aria-label={`Delete ${sc.label}`} onClick={() => setDeleteScore({ componentId: c.id, scoreId: sc.id, label: sc.label })}><Trash2 size={14} /></button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </div>

      <Modal open={!!subjectForm && editOpen} title="Edit subject" description="Update subject details and grading components. Weights must total 100% before saving." onClose={() => !saving && setEditOpen(false)}
        footer={<><Button variant="ghost" onClick={() => setEditOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void saveSubjectEdit()} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button></>}>
        {subjectForm ? (<>
          <Field label="Subject name" htmlFor="edit-sub-name"><Input id="edit-sub-name" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} /></Field>
          <Field label="Units" htmlFor="edit-sub-units" hint="Number of academic units (greater than 0)."><Input id="edit-sub-units" type="number" min={1} step={1} aria-describedby="edit-sub-units-hint" value={subjectForm.units} onChange={(e) => setSubjectForm({ ...subjectForm, units: e.target.value })} /></Field>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}>
            <input type="checkbox" checked={subjectForm.excludeFromGWA} onChange={(e) => setSubjectForm({ ...subjectForm, excludeFromGWA: e.target.checked })} /> Exclude this subject from GWA
          </label>
          <div style={{ marginTop: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div><div style={{ fontSize: 14, fontWeight: 700 }}>Grading components</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Weights must total 100%. Saving is blocked until valid.</div></div>
            <Button variant="secondary" size="sm" onClick={addComponent}><Plus size={14} /> Add component</Button>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {subjectForm.components.map((c, idx) => (
              <div key={c.id} className="card-muted" style={{ padding: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Component {idx + 1}</div>
                  <button className="btn btn-ghost btn-sm" aria-label={`Remove ${c.name || `component ${idx + 1}`}`} onClick={() => setComponentToRemove(c.id)}><X size={14} /> Remove</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(90px,.6fr) minmax(90px,.6fr)', gap: 8 }}>
                  <div><label className="label" htmlFor={`ec-name-${c.id}`}>Name</label><Input id={`ec-name-${c.id}`} value={c.name} onChange={(e) => updateComponent(c.id, { name: e.target.value })} /></div>
                  <div><label className="label" htmlFor={`ec-weight-${c.id}`}>Weight %</label><Input id={`ec-weight-${c.id}`} type="number" min={0} max={100} value={c.weight} onChange={(e) => updateComponent(c.id, { weight: e.target.value })} /></div>
                  <div><label className="label" htmlFor={`ec-drop-${c.id}`}>Drop lowest</label><Input id={`ec-drop-${c.id}`} type="number" min={0} step={1} value={c.dropLowest} onChange={(e) => updateComponent(c.id, { dropLowest: e.target.value })} placeholder="0" /></div>
                </div>
              </div>
            ))}
          </div>
          {editWeightValidation ? (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: `1px solid ${editWeightValidation.valid ? 'rgba(74,222,128,0.25)' : 'rgba(251,191,36,0.28)'}`, background: editWeightValidation.valid ? 'rgba(74,222,128,0.06)' : 'rgba(251,191,36,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}><span style={{ fontWeight: 600 }}>Total weight</span><span className="tnum" style={{ fontWeight: 700 }}>{editWeightValidation.total}%</span></div>
              <div style={{ marginTop: 4, fontSize: 12, color: editWeightValidation.valid ? '#b7f0c9' : '#f6d58a' }}>{editWeightValidation.valid ? 'Weights total 100%. This configuration can be saved.' : editWeightValidation.missing > 0 ? `Missing ${editWeightValidation.missing}% to reach 100%. Saving is blocked until total is valid.` : `Excessive by ${editWeightValidation.excessive}%. Saving is blocked until total is valid.`}</div>
            </div>
          ) : null}
        </>) : null}
      </Modal>

      <Modal open={!!componentToRemove} title="Remove component?" description="Remove this grading component from the subject draft?" onClose={() => setComponentToRemove(null)}
        footer={<><Button variant="ghost" onClick={() => setComponentToRemove(null)}>Cancel</Button><Button variant="danger" onClick={() => componentToRemove && removeComponentDraft(componentToRemove)}>Remove component</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This changes the draft only. It will be saved only when you save the subject.</p>
      </Modal>

      <Modal open={!!scoreModal} title={scoreModal?.scoreId ? 'Edit score' : 'Add score'} description={`${subj.name} — saved locally on this device.`} onClose={() => !saving && setScoreModal(null)}
        footer={<><Button variant="ghost" onClick={() => setScoreModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void saveScore()} disabled={saving}>{saving ? 'Saving…' : 'Save score'}</Button></>}>
        {scoreModal ? (
          <>
            <Field label="Label" htmlFor="score-label"><Input id="score-label" value={scoreModal.label} onChange={(e) => setScoreModal({ ...scoreModal, label: e.target.value })} placeholder="e.g. Quiz 1" /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Score" htmlFor="score-value" hint={scoreModal.notRecorded ? 'Marked as not recorded (null).' : 'Use 0 for an actual zero score.'}>
                <Input id="score-value" type="number" min={0} disabled={scoreModal.notRecorded} aria-describedby="score-value-hint" value={scoreModal.score} onChange={(e) => setScoreModal({ ...scoreModal, score: e.target.value })} placeholder="e.g. 18" />
              </Field>
              <Field label="Max score" htmlFor="score-max"><Input id="score-max" type="number" min={1} value={scoreModal.maxScore} onChange={(e) => setScoreModal({ ...scoreModal, maxScore: e.target.value })} /></Field>
            </div>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}>
              <input type="checkbox" checked={scoreModal.notRecorded} onChange={(e) => setScoreModal({ ...scoreModal, notRecorded: e.target.checked })} />
              Not recorded yet (missing score, not zero)
            </label>
            <Field label="Date (optional)" htmlFor="score-date"><Input id="score-date" type="date" value={scoreModal.date} onChange={(e) => setScoreModal({ ...scoreModal, date: e.target.value })} /></Field>
          </>
        ) : null}
      </Modal>

      <Modal open={!!deleteScore} title="Delete score?" description={deleteScore ? `Delete "${deleteScore.label}"? This removes it from local data.` : ''} onClose={() => !saving && setDeleteScore(null)}
        footer={<><Button variant="ghost" onClick={() => setDeleteScore(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDeleteScore()} disabled={saving}>{saving ? 'Deleting…' : 'Delete score'}</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This action cannot be undone.</p>
      </Modal>

      <Modal open={deleteSubjectOpen} title="Delete subject?" description={`Delete "${subj.name}"? This removes the subject from this device.`} onClose={() => !saving && setDeleteSubjectOpen(false)}
        footer={<><Button variant="ghost" onClick={() => setDeleteSubjectOpen(false)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDeleteSubject()} disabled={saving}>{saving ? 'Deleting…' : 'Delete subject'}</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This action cannot be undone. The subject and its saved scores will be removed from local data on this device.</p>
      </Modal>
    </div>
  )
}





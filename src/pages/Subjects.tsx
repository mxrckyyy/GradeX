import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Pencil, Trash2, X, ArrowRight } from 'lucide-react'
import type { GradeComponent, Subject } from '../types'
import { Button, Card, EmptyState, Field, Input, Modal, ProgressBar, Select } from '../components/ui'
import { useSubjects } from '../hooks/useSubjects'
import { useTemplates } from '../hooks/useTemplates'
import { calculateSubjectPrediction, formatGrade, formatPercentWhole } from '../lib/grading'
import { createEmptySubjectDraft, createPeriodV2Subject, getWeightValidation, newId } from '../lib/subjects/subjectService'
import { templateToSubjectComponents, templateToPeriodV2Subject } from '../lib/templates/templateService'
import { createEmptyPeriodV2Structure } from '../lib/grading'
import { getSubjectMetrics } from '../lib/subjects/subjectMetrics'

type ComponentForm = { id: string; name: string; weight: string; dropLowest: string }
type FormState = { id?: string; name: string; units: string; excludeFromGWA: boolean; gradingModel: 'legacy-v1' | 'period-v2'; components: ComponentForm[] }

function defaultComponents(): ComponentForm[] {
  const draft = createEmptySubjectDraft()
  return draft.components.map((c) => ({ id: c.id, name: c.name, weight: String(c.weight), dropLowest: c.dropLowest ? String(c.dropLowest) : '' }))
}
const emptyForm = (): FormState => ({ name: '', units: '3', excludeFromGWA: false, gradingModel: 'legacy-v1', components: defaultComponents() })

function toComponentForms(subject: Subject): ComponentForm[] {
  return subject.components.map((c) => ({ id: c.id, name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' }))
}

function parseComponentForms(forms: ComponentForm[], existing?: Subject): { components: GradeComponent[]; issues: string[] } {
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
    return {
      id: c.id || newId('comp'),
      name,
      weight,
      ...(dropLowest !== undefined ? { dropLowest } : {}),
      scores: existingComp?.scores ?? [],
    }
  })
  return { components, issues }
}

function subjectSummary(subject: Subject): { current: string; progress: number; label: string } {
  const m = getSubjectMetrics(subject)
  if (subject.gradingModel === 'period-v2') {
    const current = m.prediction?.current ?? null
    return { current: current === null ? '—' : formatGrade(current), progress: current === null ? 0 : 100, label: current === null ? 'Incomplete (overall unavailable)' : 'Complete' }
  }
  const prediction = m.prediction
  if (!prediction) return { current: '-', progress: 0, label: 'Needs setup' }
  const progress = Number.isFinite(prediction.progress) ? prediction.progress : 0
  let label = 'No grades yet'
  if (prediction.current !== null) {
    if (prediction.remainingWeight <= 0.000001) label = 'Completed'
    else if (prediction.current >= 90) label = 'Strong'
    else if (prediction.current >= 75) label = 'On track'
    else label = 'Needs attention'
  }
  return { current: formatGrade(prediction.current), progress, label }
}

export function Subjects() {
  const navigate = useNavigate()
  const { subjects, invalidRecords, loading, error, refresh, create, update, remove } = useSubjects()
  const { templates } = useTemplates()
  const [query, setQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [componentToRemove, setComponentToRemove] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return subjects
    return subjects.filter((s) => s.name.toLowerCase().includes(q))
  }, [subjects, query])

  const totalUnits = subjects.reduce((a, s) => a + s.units, 0)
  const editing = Boolean(form.id)
  const subjectToDelete = subjects.find((s) => s.id === deleteId)
  const existingEditing = subjects.find((s) => s.id === form.id)
  const parsedDraft = useMemo(() => parseComponentForms(form.components, existingEditing), [form.components, existingEditing])
  const weightValidation = getWeightValidation(parsedDraft.components)
  const weightTotal = weightValidation.total
  const weightOk = weightValidation.valid

  function openAdd() { setForm(emptyForm()); setSelectedTemplateId(''); setComponentToRemove(null); setNotice(null); setModalOpen(true) }
  function openEdit(s: Subject) {
    if (s.gradingModel === 'period-v2') {
      navigate(`/subjects/${s.id}`)
      return
    }
    setForm({ id: s.id, name: s.name, units: String(s.units), excludeFromGWA: !!s.excludeFromGWA, gradingModel: 'legacy-v1', components: toComponentForms(s) }); setSelectedTemplateId(''); setComponentToRemove(null); setNotice(null); setModalOpen(true)
  }

  function applyTemplate(templateId: string) {
    setSelectedTemplateId(templateId)
    if (!templateId) {
      setNotice(null)
      return
    }
    const tpl = templates.find((t) => t.id === templateId)
    if (!tpl) return
    const comps = templateToSubjectComponents(tpl)
    setForm((f) => ({ ...f, components: comps.map((c) => ({ id: c.id, name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' })) }))
    setNotice(`Template "${tpl.name}" applied to the draft. You can review and adjust components before saving.`)
  }
  function updateComponent(id: string, patch: Partial<ComponentForm>) {
    setForm((f) => ({ ...f, components: f.components.map((c) => c.id === id ? { ...c, ...patch } : c) }))
  }
  function addComponent() {
    setForm((f) => ({ ...f, components: [...f.components, { id: newId('comp'), name: '', weight: '0', dropLowest: '' }] }))
  }
  function removeComponent(id: string) {
    setForm((f) => ({ ...f, components: f.components.filter((c) => c.id !== id) }))
    setComponentToRemove(null)
  }

  async function save() {
    if (saving) return
    const name = form.name.trim()
    const units = Number(form.units)
    if (!name || !Number.isFinite(units) || units <= 0) { setNotice('Please enter a subject name and valid units (greater than 0).'); return }
    if (!editing && form.gradingModel === 'period-v2') {
      setSaving(true)
      try {
        const result = await createPeriodV2Subject({ name, units, excludeFromGWA: form.excludeFromGWA, gradingPeriods: createEmptyPeriodV2Structure() })
        if (!result.ok) { setNotice(result.message); return }
        await refresh()
        setNotice('Period-grading subject added. Open it to configure Class Standing and exams.')
        setModalOpen(false)
      } finally { setSaving(false) }
      return
    }
    if (parsedDraft.components.length === 0) { setNotice('Add at least one grading component.'); return }
    if (parsedDraft.issues.length > 0) { setNotice(parsedDraft.issues[0]); return }
    if (!weightValidation.valid) {
      setNotice(weightValidation.missing > 0
        ? `Total weight is ${weightTotal}%. Add ${weightValidation.missing}% to reach 100% before saving.`
        : `Total weight is ${weightTotal}%. Remove ${weightValidation.excessive}% to reach 100% before saving.`)
      return
    }
    setSaving(true)
    try {
      const input = { name, units, excludeFromGWA: form.excludeFromGWA, components: parsedDraft.components }
      const result = editing && existingEditing ? await update(existingEditing, input) : await create(input)
      if (!result.ok) { setNotice(result.message); return }
      setNotice(editing ? 'Subject updated.' : 'Subject added.')
      setModalOpen(false)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteId || saving) return
    setSaving(true)
    try {
      const result = await remove(deleteId)
      if (!result.ok) { setNotice(result.message); return }
      setNotice('Subject deleted.')
      setDeleteId(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">{subjects.length} subjects · {totalUnits} units</div>
          <h1 className="page-title">Subjects</h1>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Manage your subjects and open details to review grades.</p>
        </div>
        <Button onClick={openAdd}><Plus size={16} /> Add subject</Button>
      </div>

      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}
      {error ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(248,113,113,0.35)', color: '#fecaca', fontSize: 13 }}>Could not load subjects: {error} <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Retry</button></div> : null}
      {invalidRecords.length > 0 ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(251,191,36,0.35)', color: '#fde68a', fontSize: 13 }}>Some stored subject records could not be loaded safely and were left unchanged: {invalidRecords.map((r) => r.id ?? 'unknown id').join(', ')}.</div> : null}

      <Card style={{ padding: 14, marginBottom: 16 }}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--color-text-muted)' }} />
          <input className="input" aria-label="Search subjects" placeholder="Search subjects" value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingLeft: 36 }} />
        </div>
      </Card>

      {loading ? (
        <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading subjects…</p></Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={subjects.length === 0 ? 'No subjects yet' : 'No subjects match your search'}
          message={subjects.length === 0 ? 'Add your first subject to start tracking grades, forecasts, and targets.' : `No subjects match "${query}". Try a different name.`}
          action={subjects.length === 0 ? <Button onClick={openAdd}><Plus size={16} /> Add subject</Button> : <Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map((s) => {
            const sum = subjectSummary(s)
            return (
              <Card key={s.id} style={{ padding: 18 }}>
                <div style={{ display: 'flex', gap: 16, justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <Link to={`/subjects/${s.id}`} style={{ flex: 1, minWidth: 220, textDecoration: 'none' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-text)' }}>{s.name}</div>
                        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                          {s.units} units · {formatPercentWhole(sum.progress)}% complete {s.excludeFromGWA ? '· Excluded from GWA' : ''}
                        </div>
                      </div>
                      <div className="badge tnum" style={{ flexShrink: 0 }}>{sum.current}</div>
                    </div>
                    <div style={{ marginTop: 14 }}>
                      <ProgressBar value={sum.progress} label={`${s.name} completion`} />
                    </div>
                  </Link>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
                    <Button variant="secondary" size="sm" aria-label={s.gradingModel === 'period-v2' ? `Open ${s.name} details` : `Edit ${s.name}`} onClick={() => openEdit(s)}>{s.gradingModel === 'period-v2' ? <><ArrowRight size={14} aria-hidden="true" /> Open</> : <><Pencil size={14} aria-hidden="true" /> Edit</>}</Button>
                    <Button variant="ghost" size="sm" aria-label={`Delete ${s.name}`} onClick={() => setDeleteId(s.id)} style={{ color: '#ffb4b4' }}><Trash2 size={14} aria-hidden="true" /> Delete</Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit subject' : 'Add subject'} description={form.gradingModel === 'period-v2' && !editing ? 'Creates a Prelim/Midterm/Final subject. Configure categories and exams in Subject Details.' : 'Set subject details and grading components.'} onClose={() => !saving && setModalOpen(false)}
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>Cancel</Button><Button onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : (editing ? 'Save changes' : 'Save subject')}</Button></>}>
        {!editing ? (
          <Field label="Grading model" htmlFor="sub-model" hint="Legacy = flat components. Period grading = Prelim/Midterm/Final (60% Class Standing + 40% Major Exam).">
            <Select id="sub-model" value={form.gradingModel} onChange={(e) => setForm({ ...form, gradingModel: e.target.value as 'legacy-v1' | 'period-v2' })}>
              <option value="legacy-v1">Legacy (flat components)</option>
              <option value="period-v2">Period grading (Prelim/Midterm/Final)</option>
            </Select>
          </Field>
        ) : null}
        <Field label="Subject name" htmlFor="sub-name">
          <Input id="sub-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mathematics in the Modern World" />
        </Field>
        <Field label="Units" htmlFor="sub-units" hint="Number of academic units (greater than 0).">
          <Input id="sub-units" type="number" min={1} step={1} value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} />
        </Field>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 16 }}>
          <input type="checkbox" checked={form.excludeFromGWA} onChange={(e) => setForm({ ...form, excludeFromGWA: e.target.checked })} />
          Exclude this subject from GWA
        </label>
        {(!editing && form.gradingModel === 'period-v2') ? (<div className="card-muted" style={{ padding: 14, fontSize: 13, color: 'var(--color-text-secondary)' }}>Period grading selected. After saving, open the subject to configure Class Standing categories per period and enter Major Exam scores.</div>) : (<>
        {!editing ? (
          <Field label="Start from template (optional)" htmlFor="sub-template" hint="Copies components with fresh IDs and blank scores. Your existing data stays unchanged.">
            <Select id="sub-template" aria-describedby="sub-template-hint" value={selectedTemplateId} onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">No template</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
        ) : null}
        <div style={{ marginTop: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div><div style={{ fontSize: 14, fontWeight: 700 }}>Grading components</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Weights must total 100%. Saving is blocked until total is valid.</div></div>
          <Button variant="secondary" size="sm" onClick={addComponent}><Plus size={14} /> Add component</Button>
        </div>
        <div style={{ display: 'grid', gap: 10 }}>
          {form.components.map((c, idx) => (<div key={c.id} className="card-muted" style={{ padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}><div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Component {idx + 1}</div><button className="btn btn-ghost btn-sm" aria-label={`Remove ${c.name || `component ${idx + 1}`}`} onClick={() => setComponentToRemove(c.id)}><X size={14} /> Remove</button></div><div className="component-editor-grid"><div><label className="label" htmlFor={`c-name-${c.id}`}>Name</label><Input id={`c-name-${c.id}`} value={c.name} onChange={(e) => updateComponent(c.id, { name: e.target.value })} placeholder="e.g. Quizzes" /></div><div><label className="label" htmlFor={`c-weight-${c.id}`}>Weight %</label><Input id={`c-weight-${c.id}`} type="number" min={0} max={100} value={c.weight} onChange={(e) => updateComponent(c.id, { weight: e.target.value })} /></div><div><label className="label" htmlFor={`c-drop-${c.id}`}>Drop lowest</label><Input id={`c-drop-${c.id}`} type="number" min={0} step={1} value={c.dropLowest} onChange={(e) => updateComponent(c.id, { dropLowest: e.target.value })} placeholder="0" /></div></div></div>))}
        </div>
        <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: `1px solid ${weightOk ? 'rgba(74,222,128,0.25)' : 'rgba(251,191,36,0.28)'}`, background: weightOk ? 'rgba(74,222,128,0.06)' : 'rgba(251,191,36,0.06)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}><span style={{ fontWeight: 600 }}>Total weight</span><span className="tnum" style={{ fontWeight: 700 }}>{weightTotal}%</span></div><div style={{ marginTop: 4, fontSize: 12, color: weightOk ? '#b7f0c9' : '#f6d58a' }}>{weightOk ? 'Weights total 100%. This configuration can be saved.' : weightValidation.missing > 0 ? `Missing ${weightValidation.missing}% to reach 100%. Saving is blocked until total is valid.` : `Excessive by ${weightValidation.excessive}%. Saving is blocked until total is valid.`}</div></div>
        </>)}
      </Modal>

      <Modal open={!!componentToRemove} title="Remove component?" description="Remove this grading component from the subject draft?" onClose={() => setComponentToRemove(null)}
        footer={<><Button variant="ghost" onClick={() => setComponentToRemove(null)}>Cancel</Button><Button variant="danger" onClick={() => componentToRemove && removeComponent(componentToRemove)}>Remove component</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This changes the draft only. It will be saved only when you save the subject.</p>
      </Modal>

      <Modal open={!!deleteId} title={`Delete subject?`} description={subjectToDelete ? `Delete "${subjectToDelete.name}"? This removes the subject from this device.` : ''} onClose={() => !saving && setDeleteId(null)}
        footer={<><Button variant="ghost" onClick={() => setDeleteId(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDelete()} disabled={saving}>{saving ? 'Deleting…' : 'Delete subject'}</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This action cannot be undone. The subject and its saved scores will be removed from local data on this device.</p>
      </Modal>
    </div>
  )
}

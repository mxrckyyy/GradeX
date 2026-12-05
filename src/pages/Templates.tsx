import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Copy, X } from 'lucide-react'
import type { Template, TemplateComponent } from '../types'
import { Button, Card, EmptyState, Field, Input, Modal } from '../components/ui'
import { useTemplates } from '../hooks/useTemplates'
import { validateWeightTotal } from '../lib/grading'

type ComponentForm = { name: string; weight: string; dropLowest: string }
type Form = { id?: string; name: string; components: ComponentForm[] }

const emptyForm = (): Form => ({ name: '', components: [
  { name: 'Quizzes', weight: '30', dropLowest: '' },
  { name: 'Midterm Exam', weight: '30', dropLowest: '' },
  { name: 'Final Exam', weight: '40', dropLowest: '' },
] })

function toForm(t: Template): Form {
  return { id: t.id, name: t.name, components: t.components.map((c) => ({ name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' })) }
}

function parseComponents(forms: ComponentForm[]): { components: TemplateComponent[]; issues: string[] } {
  const issues: string[] = []
  const components: TemplateComponent[] = forms.map((c, i) => {
    const name = c.name.trim()
    if (!name) issues.push(`Component ${i + 1} name is required.`)
    const weight = c.weight.trim() === '' ? NaN : Number(c.weight)
    if (!Number.isFinite(weight)) issues.push(`Component ${i + 1} weight must be a number.`)
    let dropLowest: number | undefined
    if (c.dropLowest.trim() !== '') {
      const raw = Number(c.dropLowest)
      if (!Number.isInteger(raw) || raw < 0) issues.push(`Component ${i + 1} drop-lowest must be a non-negative integer.`)
      else dropLowest = raw
    }
    return { name, weight, ...(dropLowest !== undefined ? { dropLowest } : {}) }
  })
  return { components, issues }
}

export function Templates() {
  const { templates, invalidRecords, loading, error, refresh, create, update, remove } = useTemplates()
  const [modal, setModal] = useState<Form | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const deleting = templates.find((t) => t.id === deleteId)
  const editing = templates.find((t) => t.id === modal?.id)

  const parsed = useMemo(() => modal ? parseComponents(modal.components) : null, [modal])
  const weightValidation = useMemo(() => parsed ? validateWeightTotal(parsed.components.map((c) => c.weight)) : null, [parsed])

  function openAdd() { setModal(emptyForm()); setNotice(null) }
  function openEdit(t: Template) { setModal(toForm(t)); setNotice(null) }
  function updateComp(i: number, patch: Partial<ComponentForm>) {
    setModal((m) => m ? { ...m, components: m.components.map((c, idx) => idx === i ? { ...c, ...patch } : c) } : m)
  }

  async function save() {
    if (!modal || saving) return
    const name = modal.name.trim()
    if (!name) { setNotice('Template name is required.'); return }
    const p = parseComponents(modal.components)
    if (p.issues.length > 0) { setNotice(p.issues[0]); return }
    const w = validateWeightTotal(p.components.map((c) => c.weight))
    if (!w.valid) { setNotice(w.missing > 0 ? `Total weight is ${w.total}%. Add ${w.missing}% to reach 100%.` : `Total weight is ${w.total}%. Remove ${w.excessive}% to reach 100%.`); return }
    setSaving(true)
    try {
      const result = modal.id && editing ? await update(editing, { name, components: p.components }) : await create({ name, components: p.components })
      if (!result.ok) { setNotice(result.message); return }
      setNotice(modal.id ? 'Template updated.' : 'Template created.')
      setModal(null)
    } finally { setSaving(false) }
  }

  async function confirmDelete() {
    if (!deleteId || saving) return
    setSaving(true)
    try {
      const result = await remove(deleteId)
      if (!result.ok) { setNotice(result.message); return }
      setNotice('Template deleted.')
      setDeleteId(null)
    } finally { setSaving(false) }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">Reusable setup</div>
          <h1 className="page-title">Templates</h1>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Manage grading templates for faster subject setup.</p>
        </div>
        <Button onClick={openAdd}><Plus size={16} /> New template</Button>
      </div>

      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}
      {error ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(248,113,113,0.35)', color: '#fecaca', fontSize: 13 }}>Could not load templates: {error} <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Retry</button></div> : null}
      {invalidRecords.length > 0 ? <div className="card" role="status" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(251,191,36,0.35)', color: '#fde68a', fontSize: 13 }}>Some stored template records could not be loaded safely and were left unchanged.</div> : null}

      {loading ? (
        <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading templates…</p></Card>
      ) : templates.length === 0 ? (
        <EmptyState title="No templates yet" message="Create a template to reuse component structures when setting up subjects." action={<Button onClick={openAdd}><Plus size={16} /> New template</Button>} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          {templates.map((t) => (
            <Card key={t.id} style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t.name}</h3>
                  <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>{t.components.length} components · Total 100%</p>
                </div>
                <span className="badge"><Copy size={12} style={{ marginRight: 6 }} />Template</span>
              </div>
              <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
                {t.components.map((c, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: i === t.components.length - 1 ? 'none' : '1px solid var(--color-border)', fontSize: 14 }}>
                    <span>{c.name}{c.dropLowest ? <span className="muted"> · drop lowest {c.dropLowest}</span> : null}</span>
                    <span className="tnum muted">{c.weight}%</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button variant="secondary" size="sm" onClick={() => openEdit(t)}><Pencil size={14} /> Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => setDeleteId(t.id)}><Trash2 size={14} /> Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!modal} title={modal?.id ? 'Edit template' : 'New template'} description="Templates are saved locally on this device. Weights must total 100%." onClose={() => !saving && setModal(null)}
        footer={<><Button variant="ghost" onClick={() => setModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save template'}</Button></>}>
        {modal ? (
          <>
            <Field label="Template name" htmlFor="tpl-name"><Input id="tpl-name" value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} placeholder="e.g. Lecture (Quizzes / Midterm / Final)" /></Field>
            <div style={{ marginTop: 8, marginBottom: 8, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div><div style={{ fontSize: 14, fontWeight: 700 }}>Grading components</div><div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Weights must total 100%. Saving is blocked until valid.</div></div>
              <Button variant="secondary" size="sm" onClick={() => setModal({ ...modal, components: [...modal.components, { name: '', weight: '0', dropLowest: '' }] })}><Plus size={14} /> Add component</Button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {modal.components.map((c, idx) => (
                <div key={idx} className="card-muted" style={{ padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Component {idx + 1}</div>
                    <button className="btn btn-ghost btn-sm" aria-label={`Remove component ${idx + 1}`} onClick={() => setModal({ ...modal, components: modal.components.filter((_, i) => i !== idx) })}><X size={14} /> Remove</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(90px,.6fr) minmax(90px,.6fr)', gap: 8 }}>
                    <div><label className="label" htmlFor={`tpl-c-name-${idx}`}>Name</label><Input id={`tpl-c-name-${idx}`} value={c.name} onChange={(e) => updateComp(idx, { name: e.target.value })} placeholder="e.g. Quizzes" /></div>
                    <div><label className="label" htmlFor={`tpl-c-weight-${idx}`}>Weight %</label><Input id={`tpl-c-weight-${idx}`} type="number" min={0} max={100} value={c.weight} onChange={(e) => updateComp(idx, { weight: e.target.value })} /></div>
                    <div><label className="label" htmlFor={`tpl-c-drop-${idx}`}>Drop lowest</label><Input id={`tpl-c-drop-${idx}`} type="number" min={0} step={1} value={c.dropLowest} onChange={(e) => updateComp(idx, { dropLowest: e.target.value })} placeholder="0" /></div>
                  </div>
                </div>
              ))}
            </div>
            {weightValidation ? (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: `1px solid ${weightValidation.valid ? 'rgba(74,222,128,0.25)' : 'rgba(251,191,36,0.28)'}`, background: weightValidation.valid ? 'rgba(74,222,128,0.06)' : 'rgba(251,191,36,0.06)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}><span style={{ fontWeight: 600 }}>Total weight</span><span className="tnum" style={{ fontWeight: 700 }}>{weightValidation.total}%</span></div>
                <div style={{ marginTop: 4, fontSize: 12, color: weightValidation.valid ? '#b7f0c9' : '#f6d58a' }}>{weightValidation.valid ? 'Weights total 100%. This template can be saved.' : weightValidation.missing > 0 ? `Missing ${weightValidation.missing}% to reach 100%. Saving is blocked.` : `Excessive by ${weightValidation.excessive}%. Saving is blocked.`}</div>
              </div>
            ) : null}
          </>
        ) : null}
      </Modal>

      <Modal open={!!deleteId} title="Delete template?" description={deleting ? `Delete "${deleting.name}"?` : ''} onClose={() => !saving && setDeleteId(null)}
        footer={<><Button variant="ghost" onClick={() => setDeleteId(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDelete()} disabled={saving}>{saving ? 'Deleting…' : 'Delete template'}</Button></>}>
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>This removes only the template. Subjects already created from it will not be changed.</p>
      </Modal>
    </div>
  )
}

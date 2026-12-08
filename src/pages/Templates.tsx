import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Copy, X } from 'lucide-react'
import type { Template, TemplateComponent, TemplateGradingPeriod } from '../types'
import { Button, Card, EmptyState, Field, Input, Modal, Select } from '../components/ui'
import { useTemplates } from '../hooks/useTemplates'
import { validateWeightTotal } from '../lib/grading'

type ComponentForm = { name: string; weight: string; dropLowest: string }
type PeriodForm = { id: 'prelim'|'midterm'|'final'; label: string; categories: ComponentForm[] }
type Form = { id?: string; name: string; model: 'legacy-v1'|'period-v2'; components: ComponentForm[]; periods: PeriodForm[] }

const emptyPeriod = (id:'prelim'|'midterm'|'final', label:string): PeriodForm => ({ id, label, categories: [] })
const emptyForm = (): Form => ({ name: '', model: 'legacy-v1', components: [{ name: 'Quizzes', weight: '30', dropLowest: '' }, { name: 'Midterm Exam', weight: '30', dropLowest: '' }, { name: 'Final Exam', weight: '40', dropLowest: '' }], periods: [emptyPeriod('prelim','Prelim'), emptyPeriod('midterm','Midterm'), emptyPeriod('final','Final')] })

function toForm(t: Template): Form {
  return {
    id: t.id, name: t.name, model: t.gradingModel === 'period-v2' ? 'period-v2' : 'legacy-v1',
    components: (t.components ?? []).map((c) => ({ name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' })),
    periods: (['prelim','midterm','final'] as const).map((id) => {
      const label = id === 'prelim' ? 'Prelim' : id === 'midterm' ? 'Midterm' : 'Final'
      const p = (t.gradingPeriods ?? []).find((x) => x.id === id)
      return { id, label, categories: (p?.classStandingCategories ?? []).map((c) => ({ name: c.name, weight: String(c.weight), dropLowest: c.dropLowest !== undefined ? String(c.dropLowest) : '' })) }
    }),
  }
}
function parseComponents(forms: ComponentForm[]): { components: TemplateComponent[]; issues: string[] } {
  const issues: string[] = []; const components: TemplateComponent[] = forms.map((c, i) => { const name = c.name.trim(); if (!name) issues.push(`Component ${i + 1} name is required.`); const weight = c.weight.trim() === '' ? NaN : Number(c.weight); if (!Number.isFinite(weight)) issues.push(`Component ${i + 1} weight must be a number.`); let dropLowest: number | undefined; if (c.dropLowest.trim() !== '') { const raw = Number(c.dropLowest); if (!Number.isInteger(raw) || raw < 0) issues.push(`Component ${i + 1} drop-lowest must be a non-negative integer.`); else dropLowest = raw } return { name, weight, ...(dropLowest !== undefined ? { dropLowest } : {}) } }); return { components, issues }
}
function parsePeriods(forms: PeriodForm[]): { periods: TemplateGradingPeriod[]; issues: string[] } {
  const issues: string[] = []
  const periods = forms.map((p) => {
    const cats = p.categories.map((c, i) => { const name=c.name.trim(); if(!name) issues.push(`${p.label} category ${i+1} name is required.`); const weight=c.weight.trim()===''?NaN:Number(c.weight); if(!Number.isFinite(weight)) issues.push(`${p.label} category ${i+1} weight must be a number.`); let dropLowest:number|undefined; if(c.dropLowest.trim()!==''){const raw=Number(c.dropLowest); if(!Number.isInteger(raw)||raw<0) issues.push(`${p.label} category ${i+1} drop-lowest must be a non-negative integer.`); else dropLowest=raw;} return { name, weight, ...(dropLowest!==undefined?{dropLowest}:{}) } })
    if (cats.length === 0) issues.push(`${p.label}: add at least one Class Standing category.`)
    const w = validateWeightTotal(cats.map(c=>c.weight)); if(cats.length>0 && !w.valid) issues.push(`${p.label}: total weight is ${w.total}%. ${w.missing>0?`Add ${w.missing}%`:`Remove ${w.excessive}%` } to reach 100%.`)
    return { id: p.id, label: p.label, classStandingCategories: cats }
  })
  return { periods, issues }
}

export function Templates() {
  const { templates, invalidRecords, loading, error, refresh, create, update, remove, createPeriodV2, updatePeriodV2 } = useTemplates() as any
  const [modal, setModal] = useState<Form | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const deleting = templates.find((t: Template) => t.id === deleteId)
  const editing = templates.find((t: Template) => t.id === modal?.id)
  const parsed = useMemo(() => modal && modal.model === 'legacy-v1' ? parseComponents(modal.components) : null, [modal])
  const weightValidation = useMemo(() => parsed ? validateWeightTotal(parsed.components.map((c) => c.weight)) : null, [parsed])

  function openAdd() { setModal(emptyForm()); setNotice(null) }
  function openEdit(t: Template) { setModal(toForm(t)); setNotice(null) }
  function updateComp(i: number, patch: Partial<ComponentForm>) { setModal((m) => m ? { ...m, components: m.components.map((c, idx) => idx === i ? { ...c, ...patch } : c) } : m) }
  function updatePeriodCat(pid: Form['periods'][number]['id'], i: number, patch: Partial<ComponentForm>) { setModal((m)=> m ? ({...m, periods: m.periods.map(p=>p.id===pid?{...p,categories:p.categories.map((c,idx)=>idx===i?{...c,...patch}:c)}:p)}) : m) }
  function addPeriodCat(pid: Form['periods'][number]['id']) { setModal((m)=> m ? ({...m, periods: m.periods.map(p=>p.id===pid?{...p,categories:[...p.categories,{name:'',weight:'0',dropLowest:''}]}:p)}) : m) }
  function removePeriodCat(pid: Form['periods'][number]['id'], i:number) { setModal((m)=> m ? ({...m, periods: m.periods.map(p=>p.id===pid?{...p,categories:p.categories.filter((_,idx)=>idx!==i)}:p)}) : m) }

  async function save() {
    if (!modal || saving) return
    const name = modal.name.trim(); if (!name) { setNotice('Template name is required.'); return }
    setSaving(true)
    try {
      if (modal.model === 'period-v2') {
        const p = parsePeriods(modal.periods); if (p.issues.length > 0) { setNotice(p.issues[0]); return }
        const result = modal.id && editing ? await updatePeriodV2(editing, { name, gradingPeriods: p.periods }) : await createPeriodV2({ name, gradingPeriods: p.periods })
        if (!result.ok) { setNotice(result.message); return }
      } else {
        const p = parseComponents(modal.components); if (p.issues.length > 0) { setNotice(p.issues[0]); return }
        const w = validateWeightTotal(p.components.map((c) => c.weight)); if (!w.valid) { setNotice(w.missing > 0 ? `Total weight is ${w.total}%. Add ${w.missing}% to reach 100%.` : `Total weight is ${w.total}%. Remove ${w.excessive}% to reach 100%.`); return }
        const result = modal.id && editing ? await update(editing, { name, components: p.components }) : await create({ name, components: p.components })
        if (!result.ok) { setNotice(result.message); return }
      }
      setNotice(modal.id ? 'Template updated.' : 'Template created.'); setModal(null)
    } finally { setSaving(false) }
  }
  async function confirmDelete() { if (!deleteId || saving) return; setSaving(true); try { const result = await remove(deleteId); if (!result.ok) { setNotice(result.message); return } setNotice('Template deleted.'); setDeleteId(null) } finally { setSaving(false) } }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 24 }}>
        <div><div className="eyebrow">Reusable setup</div><h1 className="page-title">Templates</h1><p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Save grading setups and reuse them across subjects.</p></div>
        <Button onClick={openAdd}><Plus size={16} /> New template</Button>
      </div>
      {notice ? <div className="card" role="status" aria-live="polite" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(139,92,246,0.28)', color: 'var(--color-text-secondary)', fontSize: 13 }}>{notice}</div> : null}
      {error ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(248,113,113,0.35)', color: '#fecaca', fontSize: 13 }}>Could not load templates: {error} <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Retry</button></div> : null}
      {invalidRecords.length > 0 ? <div className="card" role="status" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(251,191,36,0.35)', color: '#fde68a', fontSize: 13 }}>Some stored template records could not be loaded safely and were left unchanged.</div> : null}
      {loading ? <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading templates.</p></Card> : templates.length === 0 ? <EmptyState title="No templates yet" message="Save a grading setup once, then reuse it when adding a subject." action={<Button onClick={openAdd}><Plus size={16} /> New template</Button>} /> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          {templates.map((t: Template) => (
            <Card key={t.id} style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', marginBottom: 14 }}>
                <div><h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{t.name}</h3><p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>{t.gradingModel === 'period-v2' ? 'Period grading (Prelim/Midterm/Final, 60/40)' : `${t.components.length} components • Total 100%`}</p></div>
                <span className="badge"><Copy size={12} style={{ marginRight: 6 }} />{t.gradingModel === 'period-v2' ? 'Period' : 'Template'}</span>
              </div>
              <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
                {t.gradingModel === 'period-v2' ? (t.gradingPeriods ?? []).map((p) => <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--color-border)', fontSize: 13 }}><strong>{p.label}</strong> <span className="muted">— {(p.classStandingCategories ?? []).length} CS categories</span></div>) : t.components.map((c, i) => (<div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: i === t.components.length - 1 ? 'none' : '1px solid var(--color-border)', fontSize: 14 }}><span>{c.name}{c.dropLowest ? <span className="muted"> • drop lowest {c.dropLowest}</span> : null}</span><span className="tnum muted">{c.weight}%</span></div>))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}><Button variant="secondary" size="sm" onClick={() => openEdit(t)}><Pencil size={14} /> Edit</Button><Button variant="ghost" size="sm" onClick={() => setDeleteId(t.id)}><Trash2 size={14} /> Delete</Button></div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!modal} title={modal?.id ? 'Edit template' : 'New template'} description={modal?.model === 'period-v2' ? 'Period grading template: configure Class Standing categories per period (100% of CS). Major Exam is fixed at 40%.' : 'Configure component weights. Total must be 100% before saving.'} onClose={() => !saving && setModal(null)} footer={<><Button variant="ghost" onClick={() => setModal(null)} disabled={saving}>Cancel</Button><Button onClick={() => void save()} disabled={saving}>{saving ? 'Saving.' : 'Save template'}</Button></>}>
        {modal ? (<>
          {!modal.id ? <Field label="Template type" htmlFor="tpl-model"><Select id="tpl-model" value={modal.model} onChange={(e)=>setModal({ ...modal, model: e.target.value as any })}><option value="legacy-v1">Legacy (flat components)</option><option value="period-v2">Period grading (Prelim/Midterm/Final)</option></Select></Field> : null}
          <Field label="Template name" htmlFor="tpl-name"><Input id="tpl-name" value={modal.name} onChange={(e) => setModal({ ...modal, name: e.target.value })} placeholder="e.g. Standard Lecture" /></Field>
          {modal.model === 'period-v2' ? (
            <div style={{ display: 'grid', gap: 12 }}>{modal.periods.map((p) => (
              <div key={p.id} className="card-muted" style={{ padding: 12 }}>
                <div style={{ display:'flex', justifyContent:'space-between', gap:8, alignItems:'center', marginBottom: 10 }}><div style={{ fontSize: 14, fontWeight: 700 }}>{p.label} — Class Standing categories</div><Button variant="secondary" size="sm" onClick={() => addPeriodCat(p.id)}><Plus size={14} /> Add</Button></div>
                {p.categories.length === 0 ? <div className="muted" style={{ fontSize: 12 }}>No categories yet.</div> : p.categories.map((c, i) => (
                  <div key={i} className="category-editor-grid">
                    <div><label className="label" htmlFor={`tpl-${p.id}-name-${i}`}>Name</label><Input id={`tpl-${p.id}-name-${i}`} value={c.name} onChange={(e)=>updatePeriodCat(p.id,i,{name:e.target.value})} /></div>
                    <div><label className="label" htmlFor={`tpl-${p.id}-w-${i}`}>Weight %</label><Input id={`tpl-${p.id}-w-${i}`} type="number" min={0} max={100} value={c.weight} onChange={(e)=>updatePeriodCat(p.id,i,{weight:e.target.value})} /></div>
                    <div><label className="label" htmlFor={`tpl-${p.id}-d-${i}`}>Drop lowest</label><Input id={`tpl-${p.id}-d-${i}`} type="number" min={0} step={1} value={c.dropLowest} onChange={(e)=>updatePeriodCat(p.id,i,{dropLowest:e.target.value})} placeholder="0" /></div>
                    <button className="btn btn-ghost btn-sm" onClick={()=>removePeriodCat(p.id,i)} aria-label={`Remove category ${i+1}`} title="Remove category"><X size={14} aria-hidden="true" /></button>
                  </div>
                ))}
                <div className="muted" style={{ fontSize: 12 }}>Total: {p.categories.reduce((s,c)=>s+(Number(c.weight)||0),0)}% (must be 100%)</div>
              </div>
            ))}</div>
          ) : (<>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 8 }}><div style={{ fontSize: 14, fontWeight: 700 }}>Components</div><Button variant="secondary" size="sm" onClick={() => setModal({ ...modal, components: [...modal.components, { name: '', weight: '0', dropLowest: '' }] })}><Plus size={14} /> Add</Button></div>
            <div style={{ display: 'grid', gap: 10 }}>{modal.components.map((c, i) => (<div key={i} className="card-muted" style={{ padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginBottom: 10 }}><div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Component {i + 1}</div><button className="btn btn-ghost btn-sm" aria-label={`Remove component ${i + 1}`} onClick={() => setModal({ ...modal, components: modal.components.filter((_, idx) => idx !== i) })}><X size={14} /> Remove</button></div><div className="component-editor-grid"><div><label className="label">Name</label><Input value={c.name} onChange={(e) => updateComp(i, { name: e.target.value })} /></div><div><label className="label">Weight %</label><Input type="number" min={0} max={100} value={c.weight} onChange={(e) => updateComp(i, { weight: e.target.value })} /></div><div><label className="label">Drop lowest</label><Input type="number" min={0} step={1} value={c.dropLowest} onChange={(e) => updateComp(i, { dropLowest: e.target.value })} placeholder="0" /></div></div></div>))}</div>
            {weightValidation ? <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}><span style={{ fontWeight: 600 }}>Total weight</span><span className="tnum" style={{ fontWeight: 700 }}>{weightValidation.total}%</span></div><div style={{ marginTop: 4, fontSize: 12, color: weightValidation.valid ? '#b7f0c9' : '#f6d58a' }}>{weightValidation.valid ? 'Valid.' : weightValidation.missing > 0 ? `Missing ${weightValidation.missing}%.` : `Excessive by ${weightValidation.excessive}%.`}</div></div> : null}
          </>)}
        </>) : null}
      </Modal>
      <Modal open={!!deleteId} title="Delete template?" description={deleting ? `Delete "${deleting.name}"?` : ''} onClose={() => !saving && setDeleteId(null)} footer={<><Button variant="ghost" onClick={() => setDeleteId(null)} disabled={saving}>Cancel</Button><Button variant="danger" onClick={() => void confirmDelete()} disabled={saving}>{saving ? 'Deleting.' : 'Delete template'}</Button></>}><p className="muted" style={{ margin: 0, fontSize: 14 }}>Deleting a template does not affect existing subjects.</p></Modal>
    </div>
  )
}

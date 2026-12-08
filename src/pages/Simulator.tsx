import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { useSubjects } from '../hooks/useSubjects'
import { useSettings } from '../hooks/useSettings'
import { Button, Card, EmptyState, Field, Input, Select, SectionHeader } from '../components/ui'
import { calculateOverallSubjectGrade, calculatePeriodGrade, calculateRequiredScore, calculateSubjectPrediction, formatGrade, formatPercentWhole, validateScoreEntry } from '../lib/grading'
import type { Subject } from '../types'

type HypoState = { score: string; notRecorded: boolean }

function makeInitialHypo(subject: Subject): Record<string, HypoState> {
  const map: Record<string, HypoState> = {}
  if (subject.gradingModel === 'period-v2') {
    for (const p of subject.gradingPeriods ?? []) {
      for (const c of p.classStandingCategories) for (const s of c.scores) map[s.id] = { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }
      map[`exam:${p.id}`] = { score: p.majorExam.score === null ? '' : String(p.majorExam.score), notRecorded: p.majorExam.score === null }
    }
    return map
  }
  for (const c of subject.components) for (const s of c.scores) map[s.id] = { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }
  return map
}

export function Simulator() {
  const { id } = useParams()
  const { subjects, loading, error, refresh } = useSubjects()
  const { settings, loading: settingsLoading, error: settingsError } = useSettings()
  const [subjectId, setSubjectId] = useState<string>('')
  const [targetGrade, setTargetGrade] = useState('90')
  const [targetInitialized, setTargetInitialized] = useState(false)
  const [hypo, setHypo] = useState<Record<string, HypoState>>({})
  const [notice, setNotice] = useState<string>('Adjust scores below to preview results.')

  useEffect(() => { if (settingsLoading || targetInitialized) return; const saved = settings.targetGrade; setTargetGrade(typeof saved === 'number' && Number.isFinite(saved) && saved >= 0 && saved <= 100 ? String(saved) : '90'); setTargetInitialized(true) }, [settingsLoading, settings.targetGrade, targetInitialized])
  useEffect(() => { if (subjects.length === 0) return; const preferred = id && subjects.some((s) => s.id === id) ? id : (subjectId && subjects.some((s) => s.id === subjectId) ? subjectId : subjects[0].id); if (preferred !== subjectId) setSubjectId(preferred) }, [subjects, id, subjectId])
  const subject = useMemo(() => subjects.find((s) => s.id === subjectId) ?? null, [subjects, subjectId])
  const isPeriodV2 = subject?.gradingModel === 'period-v2'
  useEffect(() => { if (subject) { setHypo(makeInitialHypo(subject)); setNotice('Loaded saved scores. Changes here are temporary.') } }, [subject?.id])

  const simulatedLegacy = useMemo(() => {
    if (!subject || subject.gradingModel === 'period-v2') return null
    return { ...subject, components: subject.components.map((c) => ({ ...c, scores: c.scores.map((s) => { const h = hypo[s.id]; if (!h) return { ...s }; if (h.notRecorded) return { ...s, score: null }; const num = h.score.trim() === '' ? NaN : Number(h.score); return { ...s, score: Number.isFinite(num) ? num : s.score } }) })) }
  }, [subject, hypo])

  const simulatedPeriods = useMemo(() => {
    if (!subject || subject.gradingModel !== 'period-v2') return null
    return (subject.gradingPeriods ?? []).map((p) => ({
      ...p,
      classStandingCategories: p.classStandingCategories.map((c) => ({ ...c, scores: c.scores.map((s) => { const h = hypo[s.id]; if (!h) return { ...s }; if (h.notRecorded) return { ...s, score: null }; const num = h.score.trim() === '' ? NaN : Number(h.score); return { ...s, score: Number.isFinite(num) ? num : s.score } }) })),
      majorExam: (() => { const h = hypo[`exam:${p.id}`]; if (!h) return { ...p.majorExam }; if (h.notRecorded) return { ...p.majorExam, score: null }; const num = h.score.trim() === '' ? NaN : Number(h.score); return { ...p.majorExam, score: Number.isFinite(num) ? num : p.majorExam.score } })(),
    }))
  }, [subject, hypo])

  const realPrediction = useMemo(() => subject && subject.gradingModel !== 'period-v2' ? calculateSubjectPrediction(subject.components) : null, [subject])
  const simPrediction = useMemo(() => simulatedLegacy ? calculateSubjectPrediction(simulatedLegacy.components) : null, [simulatedLegacy])
  const realPeriod = useMemo(() => subject?.gradingModel === 'period-v2' ? calculateOverallSubjectGrade(subject.gradingPeriods ?? []) : null, [subject])
  const simPeriod = useMemo(() => simulatedPeriods ? calculateOverallSubjectGrade(simulatedPeriods) : null, [simulatedPeriods])
  const targetNum = targetGrade.trim() === '' ? NaN : Number(targetGrade)
  const realNeeded = useMemo(() => subject && subject.gradingModel !== 'period-v2' && Number.isFinite(targetNum) ? calculateRequiredScore(subject.components, targetNum) : null, [subject, targetNum])
  const simNeeded = useMemo(() => simulatedLegacy && Number.isFinite(targetNum) ? calculateRequiredScore(simulatedLegacy.components, targetNum) : null, [simulatedLegacy, targetNum])

  function setScoreState(scoreId: string, patch: Partial<HypoState>) { setHypo((prev) => ({ ...prev, [scoreId]: { ...(prev[scoreId] ?? { score: '', notRecorded: true }), ...patch } })); setNotice('Projection updated.') }
  function reset() { if (subject) { setHypo(makeInitialHypo(subject)); const saved = settings.targetGrade; setTargetGrade(typeof saved === 'number' && Number.isFinite(saved) && saved >= 0 && saved <= 100 ? String(saved) : '90'); setNotice('Reset to saved scores and target.') } }
  function validateHypothetical(): string | null {
    if (!subject) return null
    if (subject.gradingModel === 'period-v2') {
      for (const p of subject.gradingPeriods ?? []) {
        for (const c of p.classStandingCategories) for (const s of c.scores) { const h = hypo[s.id]; if (!h || h.notRecorded) continue; const num = h.score.trim() === '' ? NaN : Number(h.score); const issues = validateScoreEntry({ ...s, score: num }); if (issues.length > 0) return `${s.label}: ${issues[0].message}` }
        const he = hypo[`exam:${p.id}`]; if (he && !he.notRecorded) { const num = he.score.trim() === '' ? NaN : Number(he.score); const issues = validateScoreEntry({ id: p.majorExam.id, label: p.majorExam.label, score: num, maxScore: p.majorExam.maxScore }); if (issues.length > 0) return `${p.label} exam: ${issues[0].message}` }
      }
      return null
    }
    for (const c of subject.components) for (const s of c.scores) { const h = hypo[s.id]; if (!h || h.notRecorded) continue; const num = h.score.trim() === '' ? NaN : Number(h.score); const issues = validateScoreEntry({ ...s, score: num }); if (issues.length > 0) return `${s.label}: ${issues[0].message}` }
    return null
  }
  const hypoError = validateHypothetical()

  if (loading) return <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading simulator...</p></Card>
  if (error) return <EmptyState title="Could not load simulator" message={error} action={<Button onClick={() => void refresh()}>Retry</Button>} />
  if (subjects.length === 0 || !subject) return <EmptyState title="No subjects available" message="Add a subject first, then test possible scores here." />

  const real = realPrediction?.ok ? realPrediction.value : null
  const sim = simPrediction?.ok ? simPrediction.value : null

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div className="eyebrow">Planning tool</div>
        <h1 className="page-title">What-If Simulator</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Test possible scores without changing saved grades.</p>
      </div>
      <div className="status-banner status-banner-info" role="status" style={{ marginBottom: 16 }}><strong style={{ color: 'var(--color-text)' }}>Simulation only.</strong> Saved grades won&apos;t change.</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
        <Card style={{ gridColumn: 'span 12', padding: 20 }} className="sim-left">
          <SectionHeader title="Try scores" subtitle="Adjust values below. Use Reset to return to saved scores." action={<Button variant="ghost" size="sm" onClick={reset}><RotateCcw size={14} aria-hidden="true" /> Reset</Button>} />
          <Field label="Subject" htmlFor="sim-subject"><Select id="sim-subject" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); }}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          {!isPeriodV2 ? <Field label="Grade you're aiming for (%)" htmlFor="sim-target" hint="Used to estimate the score you still need."><Input id="sim-target" type="number" min={0} max={100} aria-describedby="sim-target-hint" value={targetGrade} onChange={(e) => setTargetGrade(e.target.value)} /></Field> : <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>For period-based subjects, this shows projected period and overall grades.</div>}
          {settingsLoading ? <div className="muted" style={{ fontSize: 12, marginTop: -8, marginBottom: 12 }}>Loading saved target preference...</div> : null}
          {settingsError ? <div role="status" style={{ fontSize: 12, marginTop: -8, marginBottom: 12, color: '#f6d58a' }}>Could not load saved settings. Using default target (90).</div> : null}
          <div className="card-muted" style={{ padding: 14, marginTop: 8, marginBottom: 16 }}><div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Selected subject</div><div style={{ fontSize: 14 }}>{subject.name}</div><div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{subject.units} units â€¢ {isPeriodV2 ? 'Period grading (Prelim/Midterm/Final)' : `${subject.components.length} components`} â€¢ {subject.excludeFromGWA ? 'Excluded from GWA' : 'Included in GWA'}</div></div>

          {isPeriodV2 ? (
            <div style={{ display: 'grid', gap: 12 }}>
              {(subject.gradingPeriods ?? []).map((p) => (
                <div key={p.id} className="card-muted" style={{ padding: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{p.label} <span className="muted" style={{ fontWeight: 500 }}>(20/30/50 overall weight)</span></div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Class Standing (60%)</div>
                  {p.classStandingCategories.length === 0 ? <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>No categories configured.</div> : p.classStandingCategories.map((c) => (
                    <div key={c.id} style={{ marginBottom: 10 }}>
                      <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>{c.name} ({c.weight}% of CS)</div>
                      {c.scores.length === 0 ? <div className="muted" style={{ fontSize: 12 }}>No score entries.</div> : c.scores.map((s) => { const h = hypo[s.id] ?? { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }; return (
                        <div key={s.id} style={{ display: 'grid', gap: 6, marginBottom: 8 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><label htmlFor={`hypo-${s.id}`} style={{ fontSize: 13, fontWeight: 600 }}>{s.label} <span className="muted" style={{ fontWeight: 400 }}>(/ {s.maxScore})</span></label><label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}><input type="checkbox" checked={h.notRecorded} onChange={(e) => setScoreState(s.id, { notRecorded: e.target.checked })} /> Not recorded</label></div>
                          <Input id={`hypo-${s.id}`} type="number" min={0} max={s.maxScore} disabled={h.notRecorded} value={h.score} onChange={(e) => setScoreState(s.id, { score: e.target.value })} placeholder={s.score === null ? 'Enter projected score' : `Real: ${s.score}`} />
                        </div>) })}
                    </div>
                  ))}
                  <div style={{ fontSize: 13, fontWeight: 600, margin: '8px 0' }}>Major Exam (40%)</div>
                  {(() => { const key = `exam:${p.id}`; const h = hypo[key] ?? { score: p.majorExam.score === null ? '' : String(p.majorExam.score), notRecorded: p.majorExam.score === null }; return (
                    <div style={{ display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><label htmlFor={`hypo-${key}`} style={{ fontSize: 13, fontWeight: 600 }}>{p.majorExam.label} <span className="muted" style={{ fontWeight: 400 }}>(/ {p.majorExam.maxScore})</span></label><label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}><input type="checkbox" checked={h.notRecorded} onChange={(e) => setScoreState(key, { notRecorded: e.target.checked })} /> Not recorded</label></div>
                      <Input id={`hypo-${key}`} type="number" min={0} max={p.majorExam.maxScore} disabled={h.notRecorded} value={h.score} onChange={(e) => setScoreState(key, { score: e.target.value })} placeholder={p.majorExam.score === null ? 'Enter projected score' : `Real: ${p.majorExam.score}`} />
                    </div>) })()}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {subject.components.map((c) => (
                <div key={c.id} className="card-muted" style={{ padding: 14 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{c.name} <span className="muted" style={{ fontWeight: 500 }}>({c.weight}%)</span></div>
                  {c.scores.length === 0 ? <div className="muted" style={{ fontSize: 13 }}>No score entries yet. Add scores in Subject Details to simulate them here.</div> : (
                    <div style={{ display: 'grid', gap: 10 }}>{c.scores.map((s) => { const h = hypo[s.id] ?? { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }; return (
                      <div key={s.id} style={{ display: 'grid', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><label htmlFor={`hypo-${s.id}`} style={{ fontSize: 13, fontWeight: 600 }}>{s.label} <span className="muted" style={{ fontWeight: 400 }}>(/ {s.maxScore})</span></label><label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}><input type="checkbox" checked={h.notRecorded} onChange={(e) => setScoreState(s.id, { notRecorded: e.target.checked })} /> Not recorded</label></div>
                        <Input id={`hypo-${s.id}`} type="number" min={0} max={s.maxScore} disabled={h.notRecorded} value={h.score} onChange={(e) => setScoreState(s.id, { score: e.target.value })} placeholder={s.score === null ? 'Enter projected score' : `Real: ${s.score}`} />
                      </div>) })}</div>)}
                </div>))}
            </div>
          )}
          {hypoError ? <div role="alert" style={{ marginTop: 12, fontSize: 13, color: '#fecaca' }}>{hypoError}</div> : null}
        </Card>

        <div style={{ gridColumn: 'span 12' }} className="sim-right">
          <Card style={{ padding: 20, marginBottom: 16 }}>
            <SectionHeader title="Projected outcome" subtitle="Real vs. projected (calculated by the grading engine)." action={<FlaskConical size={18} color="var(--color-accent-soft)" />} />
            {isPeriodV2 && realPeriod && simPeriod ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
                  <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Real overall (20/30/50)</div><div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{realPeriod.overall === null ? 'Unavailable' : formatGrade(realPeriod.overall)}</div></div>
                  <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Projected overall</div><div style={{ fontSize: 34, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{simPeriod.overall === null ? 'Unavailable' : formatGrade(simPeriod.overall)}</div></div>
                </div>
                <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                  {simPeriod.periods.map((p) => { const realP = realPeriod.periods.find((x) => x.periodId === p.periodId); return (
                    <div key={p.periodId} className="card-muted" style={{ padding: 12, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, alignItems: 'center' }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{p.label}</div>
                      <div style={{ fontSize: 12 }}><div className="muted">CS (60%)</div><div style={{ fontWeight: 700 }}>{p.classStanding === null ? 'â€”' : formatGrade(p.classStanding)}</div></div>
                      <div style={{ fontSize: 12 }}><div className="muted">Exam (40%)</div><div style={{ fontWeight: 700 }}>{p.majorExamPercent === null ? 'â€”' : formatGrade(p.majorExamPercent)}</div></div>
                      <div style={{ fontSize: 12 }}><div className="muted">Period</div><div style={{ fontWeight: 700 }}>{p.periodGrade === null ? 'Incomplete' : formatGrade(p.periodGrade)} <span className="muted" style={{ fontWeight: 400 }}>real {realP?.periodGrade == null ? 'â€”' : formatGrade(realP.periodGrade)}</span></div></div>
                    </div>) })}
                </div>
              </>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
                <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Real current grade</div><div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{formatGrade(real?.current ?? null)}</div></div>
                <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Projected grade</div><div style={{ fontSize: 34, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{formatGrade(sim?.current ?? null)}</div></div>
                <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Score you need now</div><div style={{ fontSize: 22, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{!realNeeded ? '—' : realNeeded.needed === null ? (realNeeded.secured ? 'Target already secured' : realNeeded.noRemainingWork ? 'N/A' : '—') : formatGrade(realNeeded.needed)}</div></div>
                <div className="card-muted" style={{ padding: 16 }}><div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Score you would need</div><div style={{ fontSize: 22, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{!simNeeded ? '—' : simNeeded.needed === null ? (simNeeded.secured ? 'Target already secured' : simNeeded.noRemainingWork ? 'N/A' : '—') : formatGrade(simNeeded.needed)}</div></div>
              </div>
            )}
            <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.18)' }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{isPeriodV2 ? (simPeriod?.overall === null ? 'Overall unavailable until all periods are complete' : 'Projected overall ready') : (simNeeded?.secured ? 'Target already secured (projected)' : simNeeded?.impossible ? 'Target not reachable (projected)' : simNeeded?.needed !== null && simNeeded !== undefined ? 'Target still possible (projected)' : 'Enter a valid target and scores')}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{notice}</div>
            </div>
          </Card>
        </div>
      </div>
      <style>{`@media (min-width: 980px) { .sim-left { grid-column: span 5 !important; } .sim-right { grid-column: span 7 !important; } }`}</style>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { useSubjects } from '../hooks/useSubjects'
import { useSettings } from '../hooks/useSettings'
import { Button, Card, EmptyState, Field, Input, Select, SectionHeader } from '../components/ui'
import { calculateSubjectPrediction, calculateRequiredScore, formatGrade, formatPercentWhole, validateScoreEntry } from '../lib/grading'
import type { Subject } from '../types'

type HypoState = { score: string; notRecorded: boolean }

function makeInitialHypo(subject: Subject): Record<string, HypoState> {
  const map: Record<string, HypoState> = {}
  for (const c of subject.components) {
    for (const s of c.scores) {
      map[s.id] = { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }
    }
  }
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
  const [notice, setNotice] = useState<string>('Adjust hypothetical scores. Real saved data is never changed.')

  useEffect(() => {
    if (settingsLoading || targetInitialized) return
    const saved = settings.targetGrade
    if (typeof saved === 'number' && Number.isFinite(saved) && saved >= 0 && saved <= 100) {
      setTargetGrade(String(saved))
    } else {
      setTargetGrade('90')
    }
    setTargetInitialized(true)
  }, [settingsLoading, settings.targetGrade, targetInitialized])

  useEffect(() => {
    if (subjects.length === 0) return
    const preferred = id && subjects.some((s) => s.id === id) ? id : (subjectId && subjects.some((s) => s.id === subjectId) ? subjectId : subjects[0].id)
    if (preferred !== subjectId) setSubjectId(preferred)
  }, [subjects, id, subjectId])

  const subject = useMemo(() => subjects.find((s) => s.id === subjectId) ?? null, [subjects, subjectId])

  useEffect(() => {
    if (subject) {
      setHypo(makeInitialHypo(subject))
      setNotice('Loaded real subject scores as the simulation baseline.')
    }
  }, [subject?.id]) // reset when subject changes

  const simulatedSubject = useMemo(() => {
    if (!subject) return null
    return {
      ...subject,
      components: subject.components.map((c) => ({
        ...c,
        scores: c.scores.map((s) => {
          const h = hypo[s.id]
          if (!h) return { ...s }
          if (h.notRecorded) return { ...s, score: null }
          const num = h.score.trim() === '' ? NaN : Number(h.score)
          return { ...s, score: Number.isFinite(num) ? num : s.score }
        }),
      })),
    }
  }, [subject, hypo])

  const realPrediction = useMemo(() => subject ? calculateSubjectPrediction(subject.components) : null, [subject])
  const simPrediction = useMemo(() => simulatedSubject ? calculateSubjectPrediction(simulatedSubject.components) : null, [simulatedSubject])

  const targetNum = targetGrade.trim() === '' ? NaN : Number(targetGrade)
  const realNeeded = useMemo(() => subject && Number.isFinite(targetNum) ? calculateRequiredScore(subject.components, targetNum) : null, [subject, targetNum])
  const simNeeded = useMemo(() => simulatedSubject && Number.isFinite(targetNum) ? calculateRequiredScore(simulatedSubject.components, targetNum) : null, [simulatedSubject, targetNum])

  function setScoreState(scoreId: string, patch: Partial<HypoState>) {
    setHypo((prev) => ({ ...prev, [scoreId]: { ...(prev[scoreId] ?? { score: '', notRecorded: true }), ...patch } }))
    setNotice('Hypothetical values updated. Real saved data is unchanged.')
  }

  function reset() {
    if (subject) {
      setHypo(makeInitialHypo(subject))
      const saved = settings.targetGrade
      setTargetGrade(typeof saved === 'number' && Number.isFinite(saved) && saved >= 0 && saved <= 100 ? String(saved) : '90')
      setNotice('Simulation reset to the real saved scores and saved target preference.')
    }
  }

  function validateHypothetical(): string | null {
    if (!subject) return null
    for (const c of subject.components) {
      for (const s of c.scores) {
        const h = hypo[s.id]
        if (!h || h.notRecorded) continue
        const num = h.score.trim() === '' ? NaN : Number(h.score)
        const candidate = { ...s, score: num }
        const issues = validateScoreEntry(candidate)
        if (issues.length > 0) return `${s.label}: ${issues[0].message}`
      }
    }
    return null
  }
  const hypoError = validateHypothetical()

  if (loading) return <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading simulator…</p></Card>
  if (error) return <EmptyState title="Could not load simulator" message={error} action={<Button onClick={() => void refresh()}>Retry</Button>} />
  if (subjects.length === 0 || !subject) {
    return <EmptyState title="No subjects available" message="Add a subject first, then use the simulator to explore hypothetical outcomes." />
  }

  const real = realPrediction?.ok ? realPrediction.value : null
  const sim = simPrediction?.ok ? simPrediction.value : null

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div className="eyebrow">Planning tool</div>
        <h1 className="page-title">What-If Simulator</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Explore hypothetical outcomes using real subject data. <strong style={{ color: 'var(--color-text-secondary)' }}>Simulated changes are never saved.</strong></p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
        <Card style={{ gridColumn: 'span 12', padding: 20 }} className="sim-left">
          <SectionHeader title="Scenario inputs" subtitle="Temporary local state only. Real records are unchanged." action={<Button variant="ghost" size="sm" onClick={reset}><RotateCcw size={14} /> Reset</Button>} />

          <Field label="Subject" htmlFor="sim-subject">
            <Select id="sim-subject" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); }}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>

          <Field label="Target grade (%)" htmlFor="sim-target" hint="Used for required-score planning.">
            <Input id="sim-target" type="number" min={0} max={100} aria-describedby="sim-target-hint" value={targetGrade} onChange={(e) => setTargetGrade(e.target.value)} />
          </Field>
          {settingsLoading ? <div className="muted" style={{ fontSize: 12, marginTop: -8, marginBottom: 12 }}>Loading saved target preference…</div> : null}
          {settingsError ? <div role="status" style={{ fontSize: 12, marginTop: -8, marginBottom: 12, color: '#f6d58a' }}>Could not load saved settings. Using default target (90).</div> : null}

          <div className="card-muted" style={{ padding: 14, marginTop: 8, marginBottom: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Selected subject</div>
            <div style={{ fontSize: 14 }}>{subject.name}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{subject.units} units · {subject.components.length} components · {subject.excludeFromGWA ? 'Excluded from GWA' : 'Included in GWA'}</div>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {subject.components.map((c) => (
              <div key={c.id} className="card-muted" style={{ padding: 14 }}>
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>{c.name} <span className="muted" style={{ fontWeight: 500 }}>({c.weight}%)</span></div>
                {c.scores.length === 0 ? (
                  <div className="muted" style={{ fontSize: 13 }}>No score entries yet. Add scores in Subject Details to simulate them here.</div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {c.scores.map((s) => {
                      const h = hypo[s.id] ?? { score: s.score === null ? '' : String(s.score), notRecorded: s.score === null }
                      return (
                        <div key={s.id} style={{ display: 'grid', gap: 6 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <label htmlFor={`hypo-${s.id}`} style={{ fontSize: 13, fontWeight: 600 }}>{s.label} <span className="muted" style={{ fontWeight: 400 }}>(/ {s.maxScore})</span></label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                              <input type="checkbox" checked={h.notRecorded} onChange={(e) => setScoreState(s.id, { notRecorded: e.target.checked })} /> Not recorded
                            </label>
                          </div>
                          <Input id={`hypo-${s.id}`} type="number" min={0} max={s.maxScore} disabled={h.notRecorded} value={h.score} onChange={(e) => setScoreState(s.id, { score: e.target.value })} placeholder={s.score === null ? 'Enter hypothetical score' : `Real: ${s.score}`} />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
          {hypoError ? <div role="alert" style={{ marginTop: 12, fontSize: 13, color: '#fecaca' }}>{hypoError}</div> : null}
        </Card>

        <div style={{ gridColumn: 'span 12' }} className="sim-right">
          <Card style={{ padding: 20, marginBottom: 16 }}>
            <SectionHeader title="Projected outcome" subtitle="Real vs hypothetical (calculated by the grading engine)." action={<FlaskConical size={18} color="var(--color-accent-soft)" />} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 12 }}>
              <div className="card-muted" style={{ padding: 16 }}>
                <div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Real current grade</div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{formatGrade(real?.current ?? null)}</div>
              </div>
              <div className="card-muted" style={{ padding: 16 }}>
                <div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Hypothetical grade</div>
                <div style={{ fontSize: 34, fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{formatGrade(sim?.current ?? null)}</div>
              </div>
              <div className="card-muted" style={{ padding: 16 }}>
                <div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Real needed for target</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{!realNeeded ? '—' : realNeeded.needed === null ? (realNeeded.secured ? 'Secured' : realNeeded.noRemainingWork ? 'N/A' : '—') : formatGrade(realNeeded.needed)}</div>
              </div>
              <div className="card-muted" style={{ padding: 16 }}>
                <div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Hypothetical needed</div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{!simNeeded ? '—' : simNeeded.needed === null ? (simNeeded.secured ? 'Secured' : simNeeded.noRemainingWork ? 'N/A' : '—') : formatGrade(simNeeded.needed)}</div>
              </div>
            </div>
            <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.18)' }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{simNeeded?.secured ? 'Target secured (hypothetical)' : simNeeded?.impossible ? 'Target not reachable (hypothetical)' : simNeeded?.needed !== null && simNeeded !== undefined ? 'Target still possible (hypothetical)' : 'Enter valid target/scores to evaluate'}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{notice}</div>
            </div>
          </Card>

          <Card style={{ padding: 20 }}>
            <SectionHeader title="Comparison" subtitle="Real values come from saved data. Hypothetical values use in-memory copies only." />
            {[
              ['Real current grade', formatGrade(real?.current ?? null)],
              ['Hypothetical current grade', formatGrade(sim?.current ?? null)],
              ['Real completion', real ? `${formatPercentWhole(real.progress)}%` : '—'],
              ['Hypothetical completion', sim ? `${formatPercentWhole(sim.progress)}%` : '—'],
              ['Real remaining weight', real ? `${formatPercentWhole(real.remainingWeight)}%` : '—'],
              ['Hypothetical remaining weight', sim ? `${formatPercentWhole(sim.remainingWeight)}%` : '—'],
            ].map(([label, value], i, arr) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--color-border)' }}>
                <span className="muted" style={{ fontSize: 14 }}>{label}</span>
                <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
              </div>
            ))}
            <p className="muted" style={{ margin: '14px 0 0', fontSize: 12 }}>No hypothetical value is written to IndexedDB. Reset restores the real saved scores.</p>
          </Card>
        </div>
      </div>

      <style>{`
        @media (min-width: 980px) {
          .sim-left { grid-column: span 5 !important; }
          .sim-right { grid-column: span 7 !important; }
        }
      `}</style>
    </div>
  )
}

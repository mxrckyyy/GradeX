import { Card, EmptyState, ProgressBar, SectionHeader } from '../components/ui'
import { useSubjects } from '../hooks/useSubjects'
import { getOverallGwa, getSubjectMetrics, countSubjectsWithGrades } from '../lib/subjects/subjectMetrics'
import { calculateOverallSubjectGrade, formatGrade, formatPercentWhole } from '../lib/grading'

export function Progress() {
  const { subjects, invalidRecords, loading, error, refresh } = useSubjects()
  const metrics = subjects.map(getSubjectMetrics)
  const graded = metrics.filter((m) => m.prediction?.current !== null && m.prediction)
  const ungradedCount = metrics.filter((m) => !m.invalid && m.prediction?.current === null).length
  const gwa = getOverallGwa(subjects)
  const totalUnits = subjects.reduce((sum, s) => sum + s.units, 0)
  const excludedCount = subjects.filter((s) => s.excludeFromGWA).length

  const lowest = [...graded].sort((a, b) => (a.prediction!.current as number) - (b.prediction!.current as number))[0]
  const highest = [...graded].sort((a, b) => (b.prediction!.current as number) - (a.prediction!.current as number))[0]

  // Overall completion: weighted by component weights across valid subjects only (documented).
  const completionValues = metrics.filter((m) => m.prediction && !m.invalid).map((m) => m.prediction!.progress)
  const averageCompletion = completionValues.length > 0 ? completionValues.reduce((a, b) => a + b, 0) / completionValues.length : null

  const chartItems = graded.map((m) => ({ name: m.subject.name, current: m.prediction!.current as number }))

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div className="eyebrow">Progress</div>
        <h1 className="page-title">Progress</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>Academic standing based on your saved subjects and recorded scores.</p>
      </div>

      {error ? <div className="card" role="alert" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(248,113,113,0.35)', color: '#fecaca', fontSize: 13 }}>Could not load progress data: {error} <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Retry</button></div> : null}
      {invalidRecords.length > 0 ? <div className="card" role="status" style={{ padding: 12, marginBottom: 16, borderColor: 'rgba(251,191,36,0.35)', color: '#fde68a', fontSize: 13 }}>Some stored records could not be calculated and were left unchanged.</div> : null}

      {loading ? (
        <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading progress…</p></Card>
      ) : subjects.length === 0 ? (
        <EmptyState title="No progress yet" message="Add subjects and record scores to see progress and analytics." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
          <Card style={{ gridColumn: 'span 12', padding: 20 }}>
            <SectionHeader title="Current grade by subject" subtitle="Shows subjects with a calculated current grade. Subjects with no recorded scores are not plotted as zero." action={<span className="muted" style={{ fontSize: 13 }}>{chartItems.length} graded</span>} />
            {chartItems.length === 0 ? (
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>No graded subjects yet. Record scores to see grade comparisons.</p>
            ) : (
              <div role="img" aria-label={`Current grades by subject: ${chartItems.map((p) => `${p.name} ${formatGrade(p.current)}`).join(', ')}`} style={{ display: 'flex', alignItems: 'flex-end', gap: 14, overflowX: 'auto', paddingBottom: 6, minHeight: 220 }}>
                {chartItems.map((p) => (
                  <div key={p.name} style={{ minWidth: 72, flex: 1, textAlign: 'center' }}>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 8, fontVariantNumeric: 'tabular-nums' }}>{p.current.toFixed(0)}</div>
                    <div style={{ height: 140, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                      <div aria-hidden="true" style={{ width: 28, height: `${Math.max(0, Math.min(100, p.current))}%`, minHeight: 6, borderRadius: 999, background: p.current < 75 ? 'linear-gradient(180deg,#F87171,#DC2626)' : 'linear-gradient(180deg,#A78BFA,#7C3AED)' }} />
                    </div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 10, whiteSpace: 'nowrap' }}>{p.name}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <section style={{ gridColumn: 'span 12' }} className="progress-left">
            <Card style={{ padding: 24, background: 'linear-gradient(135deg,#8B5CF6 0%, #5B2DB8 100%)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'rgba(245,243,250,0.82)' }}>Current GWA</p>
              <div style={{ fontSize: 44, lineHeight: 1.1, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{formatGrade(gwa.gwa)}</div>
              <p style={{ margin: '10px 0 0', fontSize: 14, color: 'rgba(245,243,250,0.82)' }}>
                {gwa.gwa === null ? 'No GWA-eligible graded subjects yet.' : `Unit-weighted across ${gwa.includedSubjects.length} eligible subject${gwa.includedSubjects.length === 1 ? '' : 's'}.`}
              </p>
              <div style={{ marginTop: 18 }}>
                <div style={{ height: 8, borderRadius: 999, background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.max(0, Math.min(100, averageCompletion ?? 0))}%`, height: '100%', borderRadius: 999, background: '#fff' }} />
                </div>
                <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(245,243,250,0.82)' }}>
                  {averageCompletion === null ? 'No completion data yet' : `${formatPercentWhole(averageCompletion)}% average completion (average of subject completion percentages)`}
                </div>
              </div>
            </Card>

            <Card style={{ padding: 20, marginTop: 16 }}>
              <SectionHeader title="Needs attention" subtitle="Lowest current grade among subjects with calculated grades." />
              {!lowest ? (
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>No graded subjects yet.</p>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 17, fontWeight: 700 }}>{lowest.subject.name}</div>
                      <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                        {lowest.missingScoreCount > 0 ? `${lowest.missingScoreCount} missing score${lowest.missingScoreCount === 1 ? '' : 's'}. ` : ''}
                        {lowest.prediction && lowest.prediction.remainingWeight > 0.000001 ? `${formatPercentWhole(lowest.prediction.remainingWeight)}% weight remaining.` : 'All weighted work recorded.'}
                      </div>
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: (lowest.prediction?.current ?? 100) < 75 ? '#ffb4b4' : 'var(--color-accent-soft)', fontVariantNumeric: 'tabular-nums' }}>{formatGrade(lowest.prediction?.current ?? null)}</div>
                  </div>
                  <div style={{ marginTop: 14 }}><ProgressBar value={lowest.prediction?.progress ?? 0} label={`${lowest.subject.name} completion`} /></div>
                </>
              )}
            </Card>
          </section>

          <section style={{ gridColumn: 'span 12' }} className="progress-right">
            <Card style={{ padding: 20 }}>
              <SectionHeader title="Subject status" subtitle="Real per-subject progress. No invented trends." />
              <div style={{ display: 'grid', gap: 12 }}>
                {metrics.map((m) => (
                  <div key={m.subject.id} style={{ padding: 14, border: '1px solid var(--color-border)', borderRadius: 14, background: 'rgba(255,255,255,0.01)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{m.subject.name}</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: 'var(--color-accent-soft)' }}>{formatGrade(m.prediction?.current ?? null)}</span>
                    </div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {m.invalid ? (m.invalidMessage ?? 'Invalid grading setup.') : m.prediction?.current === null ? 'No recorded grades yet.' : `${formatPercentWhole(m.prediction?.progress ?? 0)}% complete · ${formatPercentWhole(m.prediction?.remainingWeight ?? 0)}% remaining`}
                      {m.subject.excludeFromGWA ? ' · Excluded from GWA' : ''}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card style={{ padding: 20, marginTop: 16 }}>
              <SectionHeader title="Summary" subtitle="Real data snapshot." />
              {[
                ['Total subjects', String(subjects.length)],
                ['With grades', String(countSubjectsWithGrades(metrics))],
                ['No grades yet', String(ungradedCount)],
                ['Total units', String(totalUnits)],
                ['GWA-eligible (not excluded)', String(subjects.filter((s) => !s.excludeFromGWA).length)],
                ['Excluded from GWA', String(excludedCount)],
              ].map(([label, value], i, arr) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: i === arr.length - 1 ? 'none' : '1px solid var(--color-border)' }}>
                  <span className="muted" style={{ fontSize: 14 }}>{label}</span>
                  <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
                </div>
              ))}
            </Card>
          </section>
        </div>
      )}

      <style>{`
        @media (min-width: 980px) {
          .progress-left { grid-column: span 7 !important; }
          .progress-right { grid-column: span 5 !important; }
        }
      `}</style>
    </div>
  )
}

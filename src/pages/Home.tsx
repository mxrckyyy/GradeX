import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Plus, TrendingUp } from 'lucide-react'
import { Button, Card, EmptyState, ProgressBar, SectionHeader } from '../components/ui'
import { formatDate, scoreText } from '../lib/utils'
import { useSubjects } from '../hooks/useSubjects'
import { getOverallGwa, getRecentActivities, getSubjectMetrics, countSubjectsWithGrades } from '../lib/subjects/subjectMetrics'
import { formatGrade, formatPercentWhole } from '../lib/grading'

export function Home() {
  const navigate = useNavigate()
  const { subjects, invalidRecords, loading, error, refresh } = useSubjects()

  const metrics = subjects.map(getSubjectMetrics)
  const gradedCount = countSubjectsWithGrades(metrics)
  const totalUnits = subjects.reduce((sum, s) => sum + s.units, 0)
  const gwaResult = getOverallGwa(subjects)
  const recent = getRecentActivities(subjects, 6)
  const hasSubjects = subjects.length > 0

  return (
    <div>
      <header style={{ marginBottom: 24 }}>
        <div className="eyebrow">Dashboard</div>
        <h1 className="page-title">Academic overview</h1>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14, maxWidth: 560 }}>Your grades and progress at a glance.</p>
      </header>

      {error ? <div className="status-banner status-banner-error" role="alert" style={{ marginBottom: 16 }}>Could not load your data: {error} <button className="btn btn-ghost btn-sm" onClick={() => void refresh()}>Retry</button></div> : null}
      {invalidRecords.length > 0 ? <div className="status-banner status-banner-warn" role="status" style={{ marginBottom: 16 }}>Some stored records couldn't be calculated. Open Subjects to review them.</div> : null}

      {loading ? (
        <Card style={{ padding: 20 }}><p className="muted" style={{ margin: 0 }}>Loading dashboard...</p></Card>
      ) : !hasSubjects ? (
        <EmptyState
          title="Welcome to Gradex"
          message="Add your first subject to start tracking grades and GWA."
          action={<Button onClick={() => navigate('/subjects')}><Plus size={16} aria-hidden="true" /> Add subject</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 16 }}>
          <section className="card" style={{ gridColumn: 'span 12', padding: 24, background: 'linear-gradient(135deg,#8B5CF6 0%, #5B2DB8 100%)', border: '1px solid rgba(255,255,255,0.08)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', right: -30, top: -30, width: 160, height: 160, borderRadius: 999, background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'rgba(245,243,250,0.82)' }}>Overall GWA</p>
                <div style={{ fontSize: 44, lineHeight: '50px', fontWeight: 800, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{formatGrade(gwaResult.gwa)}</div>
                <p style={{ margin: '10px 0 0', fontSize: 14, color: 'rgba(245,243,250,0.82)', maxWidth: 460 }}>
                  {gwaResult.gwa === null
                    ? 'No eligible grades yet. Add scores to subjects included in GWA.'
                    : `${gradedCount} of ${subjects.length} subjects graded • ${gwaResult.includedSubjects.length} included in GWA (${totalUnits} units).`}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ padding: '6px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.14)', fontSize: 12, fontWeight: 600 }}>Saved on this device</span>
              </div>
            </div>
          </section>

          <div style={{ gridColumn: 'span 12', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 12 }}>
            <Card style={{ padding: 18, textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{subjects.length}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Subjects</div>
            </Card>
            <Card style={{ padding: 18, textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--color-accent-soft)' }}>{gradedCount}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Has grades</div>
            </Card>
            <Card style={{ padding: 18, textAlign: 'center' }}>
              <div style={{ fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{subjects.length - gradedCount}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>Needs scores</div>
            </Card>
          </div>

          <section style={{ gridColumn: 'span 12' }} className="home-grid-main">
            <Card style={{ padding: 20, height: '100%' }}>
              <SectionHeader
                title="Subjects"
                action={<Button variant="secondary" size="sm" onClick={() => navigate('/subjects')}><Plus size={15} aria-hidden="true" /> Add subject</Button>}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {metrics.slice(0, 4).map((m) => {
                  const current = m.prediction?.current ?? null
                  const progress = m.prediction?.progress ?? 0
                  const label = m.invalid ? 'Invalid setup' : current === null ? 'No grades yet' : (m.prediction && m.prediction.remainingWeight <= 0.000001 ? 'Completed' : 'In progress')
                  return (
                    <Link key={m.subject.id} to={`/subjects/${m.subject.id}`} className="subject-row" style={{ textDecoration: 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', marginBottom: 10 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.subject.name}</div>
                          <div className="muted" style={{ fontSize: 13, marginTop: 3 }}>{m.subject.units} units • {formatPercentWhole(progress)}% complete</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-accent-soft)', fontVariantNumeric: 'tabular-nums' }}>{formatGrade(current)}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{label}</div>
                        </div>
                      </div>
                      <ProgressBar value={progress} label={`${m.subject.name} completion`} />
                    </Link>
                  )
                })}
              </div>
              <div style={{ marginTop: 14 }}>
                <Link to="/subjects" className="btn btn-ghost" style={{ paddingLeft: 0 }}>View all subjects <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            </Card>
          </section>

          <section style={{ gridColumn: 'span 12' }} className="home-grid-side">
            <Card style={{ padding: 20, height: '100%' }}>
              <SectionHeader title="Recent scores" action={<TrendingUp size={18} color="var(--color-accent-soft)" aria-hidden="true" />} />
              {recent.length === 0 ? (
                <div>
                  <p className="muted" style={{ margin: 0, fontSize: 14 }}>No scores yet. Add a score to see it here.</p>
                  <Link to="/subjects" className="btn btn-ghost" style={{ paddingLeft: 0, marginTop: 8 }}>Go to subjects <ArrowRight size={16} aria-hidden="true" /></Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {recent.map((a, i) => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderBottom: i === recent.length - 1 ? 'none' : '1px solid var(--color-border)' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>{a.label}</div>
                        <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{a.subjectName} • {formatDate(a.date)}</div>
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: a.score === 0 ? '#ffb4b4' : 'var(--color-text)' }}>{scoreText(a.score, a.maxScore)}</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>
        </div>
      )}

      <style>{`
        .subject-row {
          display: block;
          padding: 14px;
          border-radius: 14px;
          border: 1px solid var(--color-border);
          background: rgba(255,255,255,0.01);
          transition: border-color 160ms ease, background-color 160ms ease;
        }
        .subject-row:hover { border-color: var(--color-border-strong); background: rgba(139,92,246,0.04); }
        @media (min-width: 980px) {
          .home-grid-main { grid-column: span 7 !important; }
          .home-grid-side { grid-column: span 5 !important; }
        }
      `}</style>
    </div>
  )
}

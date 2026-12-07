import type { Subject, Settings } from '../../types'
import { calculateOverallSubjectGrade, calculateSubjectPrediction, formatGrade, getPercentageGradeStatus } from '../grading'
import { getOverallGwa } from '../subjects/subjectMetrics'

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function buildAcademicReportHtml(subjects: Subject[], settings: Settings, exportedAt = new Date().toISOString()): string {
  const gwa = getOverallGwa(subjects)
  const dateLabel = new Date(exportedAt).toLocaleString()
  const rows = subjects.map((subject) => {
    if (subject.gradingModel === 'period-v2') {
      const overall = calculateOverallSubjectGrade(subject.gradingPeriods ?? [])
      const p = (id: 'prelim'|'midterm'|'final') => overall.periods.find((x) => x.periodId === id)
      const pr = p('prelim'); const md = p('midterm'); const fn = p('final')
      const overallText = overall.overall === null ? 'Unavailable (incomplete)' : formatGrade(overall.overall)
      const status = overall.overall === null ? 'Incomplete' : getPercentageGradeStatus(overall.overall, settings.passingMark)
      const periodCell = (name: string, x: any) => `<div><strong>${name}:</strong> CS ${x?.classStanding == null ? '—' : escapeHtml(formatGrade(x.classStanding))} / Exam ${x?.majorExamPercent == null ? '—' : escapeHtml(formatGrade(x.majorExamPercent))} / Period ${x?.periodGrade == null ? 'Incomplete' : escapeHtml(formatGrade(x.periodGrade))}</div>`
      return `<tr>
      <td>${escapeHtml(subject.name)}<div style="color:#555;font-size:11px">Period grading (60/40 per period, 20/30/50 overall)</div></td>
      <td style="text-align:center">${escapeHtml(String(subject.units))}</td>
      <td>${periodCell('Prelim', pr)}${periodCell('Midterm', md)}${periodCell('Final', fn)}</td>
      <td style="text-align:center">${escapeHtml(overallText)}</td>
      <td>${escapeHtml(status)}</td>
      <td style="text-align:center">${subject.excludeFromGWA ? 'Yes' : 'No'}</td>
    </tr>`
    }
    const pred = calculateSubjectPrediction(subject.components)
    const current = pred.ok ? pred.value.current : null
    const status = getPercentageGradeStatus(current, settings.passingMark)
    return `<tr>
      <td>${escapeHtml(subject.name)}<div style="color:#555;font-size:11px">Legacy grading</div></td>
      <td style="text-align:center">${escapeHtml(String(subject.units))}</td>
      <td>Flat components (legacy)</td>
      <td style="text-align:center">${current === null ? '—' : escapeHtml(formatGrade(current))}</td>
      <td>${escapeHtml(status)}</td>
      <td style="text-align:center">${subject.excludeFromGWA ? 'Yes' : 'No'}</td>
    </tr>`
  }).join('')

  const emptyRow = `<tr><td colspan="6" style="text-align:center;color:#555;padding:18px;">No subjects yet.</td></tr>`
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Gradex Academic Report</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; margin: 24px; color: #111; line-height: 1.4; }
    h1 { margin: 0; font-size: 28px; } .sub { margin: 4px 0 0; color: #444; }
    .meta { margin-top: 16px; display: grid; grid-template-columns: repeat(auto-fit,minmax(180px,1fr)); gap: 10px; }
    .meta-card { border: 1px solid #d8d8e2; border-radius: 10px; padding: 10px 12px; background: #fafafe; }
    .meta-label { font-size: 12px; color: #555; margin-bottom: 4px; } .meta-value { font-size: 18px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
    th, td { border: 1px solid #d8d8e2; padding: 8px 10px; vertical-align: top; } th { background: #f3f1fb; text-align: left; }
    .note { margin-top: 16px; font-size: 12px; color: #555; }
    @media print { body { margin: 12mm; } .no-print { display: none !important; } tr, td, th { page-break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
    <button onclick="window.print()" style="padding:10px 14px;border-radius:8px;border:1px solid #5b3fd1;background:#6d4de3;color:#fff;font-weight:600;cursor:pointer;">Print / Save as PDF</button>
    <span style="font-size:12px;color:#555;">Use your browser print dialog to print or save as PDF. Local report only.</span>
  </div>
  <h1>Gradex Academic Report</h1>
  <p class="sub">Grades. Progress. Simplified. (Local report)</p>
  <div class="meta">
    <div class="meta-card"><div class="meta-label">Exported</div><div class="meta-value" style="font-size:14px;font-weight:600;">${escapeHtml(dateLabel)}</div></div>
    <div class="meta-card"><div class="meta-label">Overall GWA (%)</div><div class="meta-value">${gwa.gwa === null ? '—' : escapeHtml(formatGrade(gwa.gwa))}</div></div>
    <div class="meta-card"><div class="meta-label">Included subjects</div><div class="meta-value">${escapeHtml(String(gwa.includedSubjects.length))}</div></div>
    <div class="meta-card"><div class="meta-label">Passing mark (%)</div><div class="meta-value">${escapeHtml(formatGrade(settings.passingMark))}</div></div>
  </div>
  <table>
    <thead><tr><th>Subject</th><th style="width:70px;">Units</th><th>Period breakdown</th><th style="width:110px;">Overall/Current (%)</th><th style="width:140px;">Status</th><th style="width:90px;">Excluded from GWA</th></tr></thead>
    <tbody>${rows || emptyRow}</tbody>
  </table>
  <p class="note">Period-v2 overall is shown only when Prelim, Midterm, and Final are complete. Missing scores are not treated as zero. This report is generated locally on your device.</p>
</body>
</html>`
}

export function downloadAcademicReportHtml(subjects: Subject[], settings: Settings): void {
  const exportedAt = new Date().toISOString()
  const html = buildAcademicReportHtml(subjects, settings, exportedAt)
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  const d = new Date(exportedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  a.download = `gradex-academic-report-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.html`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function openAcademicReport(subjects: Subject[], settings: Settings): 'opened' | 'downloaded-html' {
  const html = buildAcademicReportHtml(subjects, settings, new Date().toISOString())
  const win = window.open('', '_blank')
  if (!win) { downloadAcademicReportHtml(subjects, settings); return 'downloaded-html' }
  win.document.open(); win.document.write(html); win.document.close(); return 'opened'
}

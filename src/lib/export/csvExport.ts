import type { Subject, Settings } from '../../types'
import { calculateOverallSubjectGrade, calculateSubjectPrediction, formatGrade, getPercentageGradeStatus } from '../grading'
import { getOverallGwa } from '../subjects/subjectMetrics'

function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function buildSubjectCsvRows(subjects: Subject[], settings: Settings) {
  return subjects.map((subject) => {
    if (subject.gradingModel === 'period-v2') {
      const overall = calculateOverallSubjectGrade(subject.gradingPeriods ?? [])
      const p = (id: 'prelim'|'midterm'|'final') => overall.periods.find((x) => x.periodId === id)
      const prelim = p('prelim'); const midterm = p('midterm'); const final = p('final')
      const current = overall.overall
      let recorded = 0; let missing = 0
      for (const per of subject.gradingPeriods ?? []) { for (const c of per.classStandingCategories) for (const sc of c.scores) { if (sc.score === null) missing++; else recorded++ } ; if (per.majorExam.score === null) missing++; else recorded++ }
      return {
        subjectName: subject.name, units: subject.units, gradingModel: 'period-v2',
        currentGradePercent: current === null ? '' : formatGrade(current),
        gradeStatus: current === null ? 'Incomplete' : getPercentageGradeStatus(current, settings.passingMark),
        excludeFromGwa: !!subject.excludeFromGWA, completionPercent: current === null ? '' : '100',
        recordedScores: recorded, missingScores: missing,
        prelimCS: prelim?.classStanding == null ? '' : formatGrade(prelim.classStanding),
        prelimExam: prelim?.majorExamPercent == null ? '' : formatGrade(prelim.majorExamPercent),
        prelimGrade: prelim?.periodGrade == null ? '' : formatGrade(prelim.periodGrade),
        midtermCS: midterm?.classStanding == null ? '' : formatGrade(midterm.classStanding),
        midtermExam: midterm?.majorExamPercent == null ? '' : formatGrade(midterm.majorExamPercent),
        midtermGrade: midterm?.periodGrade == null ? '' : formatGrade(midterm.periodGrade),
        finalCS: final?.classStanding == null ? '' : formatGrade(final.classStanding),
        finalExam: final?.majorExamPercent == null ? '' : formatGrade(final.majorExamPercent),
        finalGrade: final?.periodGrade == null ? '' : formatGrade(final.periodGrade),
      }
    }
    const pred = calculateSubjectPrediction(subject.components)
    const current = pred.ok ? pred.value.current : null
    let recorded = 0; let missing = 0
    for (const c of subject.components) for (const s of c.scores) { if (s.score === null) missing += 1; else recorded += 1 }
    return {
      subjectName: subject.name, units: subject.units, gradingModel: 'legacy-v1',
      currentGradePercent: current === null ? '' : formatGrade(current),
      gradeStatus: getPercentageGradeStatus(current, settings.passingMark),
      excludeFromGwa: !!subject.excludeFromGWA,
      completionPercent: pred.ok ? formatGrade(pred.value.progress) : '',
      recordedScores: recorded, missingScores: missing,
      prelimCS: '', prelimExam: '', prelimGrade: '', midtermCS: '', midtermExam: '', midtermGrade: '', finalCS: '', finalExam: '', finalGrade: '',
    }
  })
}

export function serializeSubjectsCsv(subjects: Subject[], settings: Settings, exportedAt = new Date().toISOString()): string {
  const gwa = getOverallGwa(subjects)
  const rows = buildSubjectCsvRows(subjects, settings)
  const header = ['Subject Name','Units','Grading Model','Current/Overall Grade (%)','Status','Excluded From GWA','Completion (%)','Recorded Scores','Missing Scores','Prelim CS (%)','Prelim Exam (%)','Prelim Grade (%)','Midterm CS (%)','Midterm Exam (%)','Midterm Grade (%)','Final CS (%)','Final Exam (%)','Final Grade (%)']
  const lines: string[] = []
  lines.push(`# Gradex Academic Export`)
  lines.push(`# Exported At,${csvEscape(exportedAt)}`)
  lines.push(`# GWA (%),${csvEscape(gwa.gwa === null ? '' : formatGrade(gwa.gwa))}`)
  lines.push(`# GWA Included Subjects,${csvEscape(gwa.includedSubjects.length)}`)
  lines.push(`# Passing Mark (%),${csvEscape(formatGrade(settings.passingMark))}`)
  lines.push('')
  lines.push(header.map(csvEscape).join(','))
  for (const row of rows) lines.push([row.subjectName,row.units,row.gradingModel,row.currentGradePercent,row.gradeStatus,row.excludeFromGwa ? 'Yes' : 'No',row.completionPercent,row.recordedScores,row.missingScores,row.prelimCS,row.prelimExam,row.prelimGrade,row.midtermCS,row.midtermExam,row.midtermGrade,row.finalCS,row.finalExam,row.finalGrade].map(csvEscape).join(','))
  if (rows.length === 0) lines.push(['No subjects yet','','','','','','','','','','','','','','','','',''].map(csvEscape).join(','))
  return lines.join('\r\n')
}

export function getCsvFilename(exportedAt: string): string {
  const d = new Date(exportedAt)
  const safe = isNaN(d.getTime()) ? new Date() : d
  const pad = (n: number) => String(n).padStart(2, '0')
  return `gradex-academic-export-${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}-${pad(safe.getHours())}${pad(safe.getMinutes())}${pad(safe.getSeconds())}.csv`
}

export function downloadCsv(subjects: Subject[], settings: Settings): void {
  const exportedAt = new Date().toISOString()
  const csv = serializeSubjectsCsv(subjects, settings, exportedAt)
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = getCsvFilename(exportedAt)
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

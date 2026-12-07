import type { Subject } from '../../types'
import { calculateOverallSubjectGrade, calculateSubjectPrediction, calculateGwaFromSubjects, type SubjectPrediction } from '../grading'

export type SubjectMetrics = {
  subject: Subject
  prediction: SubjectPrediction | null
  invalid: boolean
  invalidMessage?: string
  recordedScoreCount: number
  missingScoreCount: number
  totalScoreCount: number
  periodOverallIncomplete?: boolean
}

export function getSubjectMetrics(subject: Subject): SubjectMetrics {
  if (subject.gradingModel === 'period-v2') {
    const periods = subject.gradingPeriods ?? []
    const overall = calculateOverallSubjectGrade(periods)
    let recordedScoreCount = 0
    let missingScoreCount = 0
    let totalScoreCount = 0
    for (const p of periods) {
      for (const c of p.classStandingCategories) {
        for (const sc of c.scores) { totalScoreCount += 1; if (sc.score === null) missingScoreCount += 1; else recordedScoreCount += 1 }
      }
      totalScoreCount += 1
      if (p.majorExam.score === null) missingScoreCount += 1; else recordedScoreCount += 1
    }
    const invalid = overall.periods.some((p) => p.issues.length > 0)
    const allComplete = overall.periods.every((p) => p.periodGrade !== null && p.issues.length === 0)
    return {
      subject,
      prediction: { current: overall.overall, pessimistic: overall.overall, realistic: overall.overall, optimistic: overall.overall, progress: allComplete ? 100 : 0, remainingWeight: allComplete ? 0 : 100, weightDone: allComplete ? 100 : 0, weightedDone: 0, totalWeight: 100, components: [] },
      invalid,
      invalidMessage: invalid ? overall.periods.flatMap((p) => p.issues)[0]?.message : undefined,
      recordedScoreCount,
      missingScoreCount,
      totalScoreCount,
      periodOverallIncomplete: !allComplete,
    }
  }

  const predictionResult = calculateSubjectPrediction(subject.components)
  let recordedScoreCount = 0
  let missingScoreCount = 0
  let totalScoreCount = 0
  for (const c of subject.components) {
    for (const sc of c.scores) {
      totalScoreCount += 1
      if (sc.score === null) missingScoreCount += 1
      else recordedScoreCount += 1
    }
  }
  return {
    subject,
    prediction: predictionResult.ok ? predictionResult.value : null,
    invalid: !predictionResult.ok,
    invalidMessage: predictionResult.ok ? undefined : predictionResult.issues[0]?.message,
    recordedScoreCount,
    missingScoreCount,
    totalScoreCount,
  }
}

export function getOverallGwa(subjects: Subject[]) {
  // Use authoritative per-subject grade (legacy or period-v2). Period-v2 contributes only when overall is complete.
  let totalUnits = 0
  let weighted = 0
  const includedSubjects: { id: string; subjectId: string; name: string; units: number; grade: number }[] = []
  const excludedSubjectIds: string[] = []
  let invalidSubjects = 0
  let incompleteSubjects = 0
  for (const s of subjects) {
    if (s.excludeFromGWA) { excludedSubjectIds.push(s.id); continue }
    const m = getSubjectMetrics(s)
    if (m.invalid) { invalidSubjects += 1; continue }
    const grade = m.prediction?.current ?? null
    if (grade === null) { incompleteSubjects += 1; continue }
    if (!Number.isFinite(s.units) || s.units <= 0) { invalidSubjects += 1; continue }
    totalUnits += s.units
    weighted += grade * s.units
    includedSubjects.push({ id: s.id, subjectId: s.id, name: s.name, units: s.units, grade })
  }
  const gwa = totalUnits > 0 ? weighted / totalUnits : null
  return { gwa, value: gwa, totalUnits, includedSubjects, excludedSubjectIds, invalidSubjects, incompleteSubjects }
}

export type RecentActivity = {
  id: string
  subjectName: string
  componentName: string
  label: string
  score: number | null
  maxScore: number
  date?: string
}

export function getRecentActivities(subjects: Subject[], limit = 8): RecentActivity[] {
  const items: RecentActivity[] = []
  for (const subject of subjects) {
    if (subject.gradingModel === 'period-v2') {
      for (const period of (subject.gradingPeriods ?? [])) {
        for (const component of period.classStandingCategories) {
          for (const sc of component.scores) {
            items.push({ id: `${subject.id}-${period.id}-${component.id}-${sc.id}`, subjectName: subject.name, componentName: `${period.label} Â· ${component.name}`, label: sc.label, score: sc.score, maxScore: sc.maxScore, date: sc.date })
          }
        }
        items.push({ id: `${subject.id}-${period.id}-exam`, subjectName: subject.name, componentName: `${period.label} Â· Major Exam`, label: period.majorExam.label, score: period.majorExam.score, maxScore: period.majorExam.maxScore, date: period.majorExam.date })
      }
    } else {
      for (const component of subject.components) {
        for (const sc of component.scores) {
          items.push({ id: `${subject.id}-${component.id}-${sc.id}`, subjectName: subject.name, componentName: component.name, label: sc.label, score: sc.score, maxScore: sc.maxScore, date: sc.date })
        }
      }
    }
  }
  // Only show items with a real date as "recent"; otherwise keep stable order at end.
  items.sort((a, b) => {
    if (a.date && b.date) return b.date.localeCompare(a.date)
    if (a.date) return -1
    if (b.date) return 1
    return a.subjectName.localeCompare(b.subjectName)
  })
  return items.slice(0, limit)
}

export function countSubjectsWithGrades(metrics: SubjectMetrics[]): number {
  return metrics.filter((m) => m.prediction?.current !== null && m.prediction !== null).length
}

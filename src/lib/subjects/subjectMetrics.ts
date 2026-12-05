import type { Subject, Score } from '../../types'
import { calculateSubjectPrediction, calculateGwaFromSubjects, type SubjectPrediction } from '../grading'

export type SubjectMetrics = {
  subject: Subject
  prediction: SubjectPrediction | null
  invalid: boolean
  invalidMessage?: string
  recordedScoreCount: number
  missingScoreCount: number
  totalScoreCount: number
}

export function getSubjectMetrics(subject: Subject): SubjectMetrics {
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
  return calculateGwaFromSubjects(subjects.map((s) => ({
    id: s.id,
    name: s.name,
    units: s.units,
    excludeFromGWA: s.excludeFromGWA,
    components: s.components,
  })))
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
    for (const component of subject.components) {
      for (const sc of component.scores) {
        items.push({
          id: `${subject.id}-${component.id}-${sc.id}`,
          subjectName: subject.name,
          componentName: component.name,
          label: sc.label,
          score: sc.score,
          maxScore: sc.maxScore,
          date: sc.date,
        })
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

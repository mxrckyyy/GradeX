export type GradingScale = 'percentage' | 'philippine'

export type Score = {
  id: string
  label: string
  score: number | null // null = not recorded (distinct from 0)
  maxScore: number
  date?: string
}

export type GradeComponent = {
  id: string
  name: string
  weight: number
  dropLowest?: number
  scores: Score[]
}

export type GradingPeriodId = 'prelim' | 'midterm' | 'final'

export type ClassStandingCategory = {
  id: string
  name: string
  weight: number // percent of Class Standing (must total 100 across period categories)
  dropLowest?: number
  scores: Score[]
}

export type MajorExam = {
  id: string
  label: string
  score: number | null
  maxScore: number
  date?: string
}

export type GradingPeriod = {
  id: GradingPeriodId
  label: string
  classStandingCategories: ClassStandingCategory[]
  majorExam: MajorExam
}

export type SubjectMigrationMeta = {
  source: 'legacy-v1'
  mappedByUser: boolean
  migratedAt?: string
  notes?: string
}

export type Subject = {
  id: string
  name: string
  units: number
  excludeFromGWA?: boolean
  gradingModel?: 'legacy-v1' | 'period-v2'
  /** v1 flat components. Authoritative only when gradingModel is legacy-v1/undefined. */
  components: GradeComponent[]
  /** v2 period structure. Authoritative only when gradingModel is period-v2. */
  gradingPeriods?: GradingPeriod[]
  /** Preserved legacy source; never authoritative for period-v2 calculations. */
  legacyComponents?: GradeComponent[]
  migration?: SubjectMigrationMeta
  createdAt?: string
  updatedAt?: string
}

export type LegacySubject = Subject & { gradingModel?: 'legacy-v1' }
export type PeriodV2Subject = Subject & { gradingModel: 'period-v2'; gradingPeriods: GradingPeriod[] }

export type TemplateComponent = {
  name: string
  weight: number
  dropLowest?: number
}

export type TemplateClassStandingCategory = {
  name: string
  weight: number
  dropLowest?: number
}

export type TemplateGradingPeriod = {
  id: GradingPeriodId
  label: string
  classStandingCategories: TemplateClassStandingCategory[]
}

export type Template = {
  id: string
  name: string
  gradingModel?: 'legacy-v1' | 'period-v2'
  /** v2 period template (class standing structure only; no scores/major-exam scores). */
  gradingPeriods?: TemplateGradingPeriod[]
  /** v1 legacy flat components. */
  components: TemplateComponent[]
  createdAt?: string
  updatedAt?: string
}

export type Settings = {
  gradingScale: GradingScale
  passingMark: number
  targetGrade: number
  updatedAt?: string
}

export type SettingsRecord = Settings & { key: 'app' }

export type MetaRecord = {
  key: string
  value: unknown
}

export type BackupMetadata = {
  app: 'Gradex'
  backupVersion: number
  schemaVersion: number
  exportedAt: string
}

export type Activity = {
  id: string
  subjectName: string
  label: string
  score: number | null
  maxScore: number
  date: string
}

export const DEFAULT_SETTINGS: Settings = {
  gradingScale: 'percentage',
  passingMark: 75,
  targetGrade: 90,
}

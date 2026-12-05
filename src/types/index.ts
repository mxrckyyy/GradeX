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

export type Subject = {
  id: string
  name: string
  units: number
  excludeFromGWA?: boolean
  components: GradeComponent[]
  createdAt?: string
  updatedAt?: string
}

export type TemplateComponent = {
  name: string
  weight: number
  dropLowest?: number
}

export type Template = {
  id: string
  name: string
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
  targetGrade: 85,
}

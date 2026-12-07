export function formatGrade(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toFixed(2)
}

export function formatPercentWhole(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return String(Math.round(value))
}

export function formatWeight(value: number): string {
  if (!Number.isFinite(value)) return '—'
  // Preserve whole-number display when possible; otherwise show minimal decimals.
  if (Number.isInteger(value)) return String(value)
  return String(Number(value.toFixed(2)))
}

export function formatRawScore(score: number | null): string {
  if (score === null) return 'Not recorded'
  return String(score) // preserve original numeric value (no forced decimal formatting)
}

export function formatScoreFraction(score: number | null, maxScore: number): string {
  return `${formatRawScore(score)} / ${String(maxScore)}`
}

export function getPercentageGradeStatus(current: number | null, passingMark: number): 'No grade yet' | 'Passing' | 'Below passing mark' {
  if (current === null || !Number.isFinite(current)) return 'No grade yet'
  return current >= passingMark ? 'Passing' : 'Below passing mark'
}

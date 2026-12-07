import { templatesRepo } from '../../repositories/templatesRepo'
import type { GradeComponent, GradingPeriod, Subject, Template, TemplateComponent, TemplateGradingPeriod } from '../../types'
import { createEmptyPeriodV2Structure, validateDropCount, validateComponentWeight, validateWeightTotal, issue, type ValidationIssue } from '../grading'
import { newId, nowIso, type SaveResult } from '../subjects/subjectService'
export type { SaveResult }

export function normalizeTemplateComponent(c: TemplateComponent): TemplateComponent {
  return { name: c.name, weight: c.weight, ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}) }
}

function normalizeTemplatePeriod(p: TemplateGradingPeriod): TemplateGradingPeriod {
  return { id: p.id, label: p.label, classStandingCategories: Array.isArray(p.classStandingCategories) ? p.classStandingCategories.map((c) => ({ name: c.name, weight: c.weight, ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}) })) : [] }
}

export function normalizeTemplate(t: Template): Template {
  const model = t.gradingModel === 'period-v2' ? 'period-v2' : 'legacy-v1'
  return {
    id: t.id,
    name: t.name,
    gradingModel: model,
    components: Array.isArray(t.components) ? t.components.map(normalizeTemplateComponent) : [],
    ...(model === 'period-v2' && Array.isArray(t.gradingPeriods) ? { gradingPeriods: t.gradingPeriods.map(normalizeTemplatePeriod) } : {}),
    ...(t.createdAt ? { createdAt: t.createdAt } : {}),
    ...(t.updatedAt ? { updatedAt: t.updatedAt } : {}),
  }
}

export function validateTemplateDraft(input: { name: string; components: TemplateComponent[] }): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!input.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Template name is required.', 'name'))
  if (!Array.isArray(input.components) || input.components.length === 0) {
    issues.push(issue('MISSING_REQUIRED_INPUT', 'At least one grading component is required.', 'components'))
    return issues
  }
  input.components.forEach((c, i) => {
    const label = `Component ${i + 1}`
    if (!c.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', `${label} name is required.`, `${label}.name`))
    issues.push(...validateComponentWeight(c.weight, `${label}.weight`).map((x) => ({ ...x, field: `${label}.weight` })))
    issues.push(...validateDropCount(c.dropLowest, `${label}.dropLowest`).map((x) => ({ ...x, field: `${label}.dropLowest` })))
  })
  const weightValidation = validateWeightTotal(input.components.map((c) => c.weight))
  issues.push(...weightValidation.issues)
  return issues
}

export function validatePeriodV2TemplateDraft(input: { name: string; gradingPeriods: TemplateGradingPeriod[] }): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  if (!input.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Template name is required.', 'name'))
  const ids = new Set((input.gradingPeriods ?? []).map((p) => p.id))
  for (const id of ['prelim','midterm','final'] as const) if (!ids.has(id)) issues.push(issue('MISSING_REQUIRED_INPUT', `Missing ${id} period.`))
  for (const p of input.gradingPeriods ?? []) {
    const cats = p.classStandingCategories ?? []
    if (cats.length === 0) { issues.push(issue('MISSING_REQUIRED_INPUT', `${p.label}: add at least one Class Standing category.`)); continue }
    cats.forEach((c, i) => {
      const label = `${p.label} category ${i + 1}`
      if (!c.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', `${label} name is required.`))
      issues.push(...validateComponentWeight(c.weight, `${label}.weight`))
      issues.push(...validateDropCount(c.dropLowest, `${label}.dropLowest`))
    })
    const total = validateWeightTotal(cats.map((c) => c.weight))
    issues.push(...total.issues.map((x) => ({ ...x, message: `${p.label}: ${x.message}` })))
  }
  return issues
}

export function validatePersistedTemplate(record: unknown): { ok: true; template: Template } | { ok: false; issues: ValidationIssue[] } {
  if (!record || typeof record !== 'object') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Stored template record is not an object.')] }
  const t = record as any
  if (typeof t.id !== 'string' || !t.id) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Template id is missing.', 'id')] }
  if (typeof t.name !== 'string' || !t.name.trim()) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Template name is missing.', 'name')] }
  if (t.gradingModel === 'period-v2') {
    const issues = validatePeriodV2TemplateDraft({ name: t.name, gradingPeriods: Array.isArray(t.gradingPeriods) ? t.gradingPeriods : [] })
    if (issues.length > 0) return { ok: false, issues }
    return { ok: true, template: normalizeTemplate({ ...t, components: Array.isArray(t.components) ? t.components : [] }) }
  }
  if (!Array.isArray(t.components)) return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Template components are missing.', 'components')] }
  const draftIssues = validateTemplateDraft({ name: t.name as string, components: t.components as TemplateComponent[] })
  if (draftIssues.length > 0) return { ok: false, issues: draftIssues }
  return { ok: true, template: normalizeTemplate(t as Template) }
}

export async function createTemplate(input: { name: string; components: TemplateComponent[] }): Promise<SaveResult<Template>> {
  const components = input.components.map(normalizeTemplateComponent)
  const issues = validateTemplateDraft({ name: input.name, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const template: Template = normalizeTemplate({ id: newId('tpl'), name: input.name.trim(), gradingModel: 'legacy-v1', components, createdAt: ts, updatedAt: ts })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function updateTemplate(existing: Template, input: { name: string; components: TemplateComponent[] }): Promise<SaveResult<Template>> {
  if (existing.gradingModel === 'period-v2') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Use period-v2 template update.')], message: 'This is a period-grading template.' }
  const components = input.components.map(normalizeTemplateComponent)
  const issues = validateTemplateDraft({ name: input.name, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const template: Template = normalizeTemplate({ ...existing, name: input.name.trim(), gradingModel: 'legacy-v1', components, createdAt: existing.createdAt ?? nowIso(), updatedAt: nowIso() })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function createPeriodV2Template(input: { name: string; gradingPeriods: TemplateGradingPeriod[] }): Promise<SaveResult<Template>> {
  const issues = validatePeriodV2TemplateDraft(input)
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const template: Template = normalizeTemplate({ id: newId('tpl'), name: input.name.trim(), gradingModel: 'period-v2', components: [], gradingPeriods: input.gradingPeriods, createdAt: ts, updatedAt: ts })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function updatePeriodV2Template(existing: Template, input: { name: string; gradingPeriods: TemplateGradingPeriod[] }): Promise<SaveResult<Template>> {
  const issues = validatePeriodV2TemplateDraft(input)
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const template: Template = normalizeTemplate({ ...existing, name: input.name.trim(), gradingModel: 'period-v2', components: [], gradingPeriods: input.gradingPeriods, createdAt: existing.createdAt ?? ts, updatedAt: ts })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function deleteTemplate(id: string): Promise<void> { await templatesRepo.delete(id) }

export function templateToSubjectComponents(template: Template): GradeComponent[] {
  return template.components.map((c) => ({ id: newId('comp'), name: c.name, weight: c.weight, ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}), scores: [] }))
}

export function templateToPeriodV2Subject(template: Template, name: string, units: number, excludeFromGWA: boolean): Subject {
  const src = template.gradingModel === 'period-v2' && Array.isArray(template.gradingPeriods) ? template.gradingPeriods : []
  const base = createEmptyPeriodV2Structure()
  const periods: GradingPeriod[] = base.map((p) => {
    const tp = src.find((x) => x.id === p.id)
    return {
      ...p,
      classStandingCategories: (tp?.classStandingCategories ?? []).map((c) => ({ id: newId('cat'), name: c.name, weight: c.weight, ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}), scores: [] })),
      majorExam: { ...p.majorExam, id: newId('exam'), score: null },
    }
  })
  const ts = nowIso()
  return { id: newId('sub'), name, units, excludeFromGWA, gradingModel: 'period-v2', gradingPeriods: periods, components: [], createdAt: ts, updatedAt: ts }
}

import { templatesRepo } from '../../repositories/templatesRepo'
import type { Template, TemplateComponent, GradeComponent } from '../../types'
import { validateDropCount, validateComponentWeight, validateWeightTotal, issue, type ValidationIssue } from '../grading'
import { newId, nowIso, type SaveResult } from '../subjects/subjectService'
export type { SaveResult }

export function normalizeTemplateComponent(c: TemplateComponent): TemplateComponent {
  return {
    name: c.name,
    weight: c.weight,
    ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}),
  }
}

export function normalizeTemplate(t: Template): Template {
  return {
    id: t.id,
    name: t.name,
    components: Array.isArray(t.components) ? t.components.map(normalizeTemplateComponent) : [],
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

export function validatePersistedTemplate(record: unknown): { ok: true; template: Template } | { ok: false; issues: ValidationIssue[] } {
  if (!record || typeof record !== 'object') return { ok: false, issues: [issue('MISSING_REQUIRED_INPUT', 'Stored template record is not an object.')] }
  const t = record as Partial<Template>
  const issues: ValidationIssue[] = []
  if (typeof t.id !== 'string' || !t.id) issues.push(issue('MISSING_REQUIRED_INPUT', 'Template id is missing.', 'id'))
  if (typeof t.name !== 'string' || !t.name.trim()) issues.push(issue('MISSING_REQUIRED_INPUT', 'Template name is missing.', 'name'))
  if (!Array.isArray(t.components)) issues.push(issue('MISSING_REQUIRED_INPUT', 'Template components are missing.', 'components'))
  if (issues.length > 0) return { ok: false, issues }
  const draftIssues = validateTemplateDraft({ name: t.name as string, components: t.components as TemplateComponent[] })
  if (draftIssues.length > 0) return { ok: false, issues: draftIssues }
  return { ok: true, template: normalizeTemplate(t as Template) }
}

export async function createTemplate(input: { name: string; components: TemplateComponent[] }): Promise<SaveResult<Template>> {
  const components = input.components.map(normalizeTemplateComponent)
  const issues = validateTemplateDraft({ name: input.name, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const ts = nowIso()
  const template: Template = normalizeTemplate({ id: newId('tpl'), name: input.name.trim(), components, createdAt: ts, updatedAt: ts })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function updateTemplate(existing: Template, input: { name: string; components: TemplateComponent[] }): Promise<SaveResult<Template>> {
  const components = input.components.map(normalizeTemplateComponent)
  const issues = validateTemplateDraft({ name: input.name, components })
  if (issues.length > 0) return { ok: false, issues, message: issues[0].message }
  const template: Template = normalizeTemplate({ ...existing, name: input.name.trim(), components, createdAt: existing.createdAt ?? nowIso(), updatedAt: nowIso() })
  await templatesRepo.put(template)
  return { ok: true, value: template }
}

export async function deleteTemplate(id: string): Promise<void> {
  await templatesRepo.delete(id)
}

export function templateToSubjectComponents(template: Template): GradeComponent[] {
  // Fresh IDs for subject components; no score copying.
  return template.components.map((c) => ({
    id: newId('comp'),
    name: c.name,
    weight: c.weight,
    ...(c.dropLowest !== undefined ? { dropLowest: c.dropLowest } : {}),
    scores: [],
  }))
}

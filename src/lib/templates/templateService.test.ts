import { describe, expect, it } from 'vitest'
import { templateToPeriodV2Subject, validatePeriodV2TemplateDraft } from './templateService'

describe('period-v2 templates', () => {
  it('validates category totals per period', () => {
    const issues = validatePeriodV2TemplateDraft({
      name: 'T',
      gradingPeriods: [
        { id: 'prelim', label: 'Prelim', classStandingCategories: [{ name: 'Quiz', weight: 60 }] },
        { id: 'midterm', label: 'Midterm', classStandingCategories: [{ name: 'Quiz', weight: 100 }] },
        { id: 'final', label: 'Final', classStandingCategories: [{ name: 'Quiz', weight: 100 }] },
      ],
    })
    expect(issues.some((i) => i.message.includes('Prelim'))).toBe(true)
  })

  it('applies template as new period-v2 subject with fresh IDs and blank scores', () => {
    const subject = templateToPeriodV2Subject({
      id: 'tpl-1', name: 'Tpl', gradingModel: 'period-v2', components: [], createdAt: 'x', updatedAt: 'x',
      gradingPeriods: [
        { id: 'prelim', label: 'Prelim', classStandingCategories: [{ name: 'Quiz', weight: 100 }] },
        { id: 'midterm', label: 'Midterm', classStandingCategories: [{ name: 'Quiz', weight: 100 }] },
        { id: 'final', label: 'Final', classStandingCategories: [{ name: 'Quiz', weight: 100 }] },
      ],
    } as any, 'Math', 3, false)
    expect(subject.gradingModel).toBe('period-v2')
    expect(subject.name).toBe('Math')
    expect(subject.components).toEqual([])
    expect(subject.gradingPeriods?.[0].classStandingCategories[0].scores).toEqual([])
    expect(subject.gradingPeriods?.[0].classStandingCategories[0].id).not.toBe('Quiz')
    expect(subject.id).not.toBe('tpl-1')
  })
})

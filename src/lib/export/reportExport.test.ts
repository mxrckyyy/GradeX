import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildAcademicReportHtml, openAcademicReport } from './reportExport'
import type { Subject } from '../../types'

const settings = { gradingScale: 'percentage' as const, passingMark: 75, targetGrade: 90 }
function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return { id: 'sub-1', name: 'Math <101>', units: 3, excludeFromGWA: false, gradingModel: 'legacy-v1', components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 's1', label: 'Q1', score: 18, maxScore: 20 }] }], ...overrides }
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('academic report export', () => {
  it('builds an HTML report with escaped content and grade data', () => {
    const html = buildAcademicReportHtml([makeSubject()], settings, '2026-12-07T00:00:00.000Z')
    expect(html).toContain('Gradex Academic Report')
    expect(html).toContain('Math &lt;101&gt;')
    expect(html).toContain('90.00')
    expect(html).toContain('Overall GWA (%)')
    expect(html).toContain('Print / Save as PDF')
  })

  it('shows GWA summary, passing/failing status, and excluded-from-GWA rows', () => {
    const includedPass = makeSubject({ id: 's1', name: 'Passing Subject', units: 3, excludeFromGWA: false, components: [{ id: 'c1', name: 'Quiz', weight: 100, scores: [{ id: 'a', label: 'Q1', score: 75, maxScore: 100 }] }] })
    const includedFail = makeSubject({ id: 's2', name: 'Failing Subject', units: 2, excludeFromGWA: false, components: [{ id: 'c2', name: 'Quiz', weight: 100, scores: [{ id: 'b', label: 'Q1', score: 74, maxScore: 100 }] }] })
    const excluded = makeSubject({ id: 's3', name: 'Excluded Subject', units: 5, excludeFromGWA: true, components: [{ id: 'c3', name: 'Quiz', weight: 100, scores: [{ id: 'c', label: 'Q1', score: 99, maxScore: 100 }] }] })
    const html = buildAcademicReportHtml([includedPass, includedFail, excluded], settings, '2026-12-07T00:00:00.000Z')
    expect(html).toContain('>74.60<')
    expect(html).toContain('Included subjects')
    expect(html).toContain('>2<')
    expect(html).toContain('Passing')
    expect(html).toContain('Below passing mark')
    expect(html).toContain('Yes')
  })

  it('renders an empty-state report', () => {
    const html = buildAcademicReportHtml([], settings, '2026-12-07T00:00:00.000Z')
    expect(html).toContain('No subjects yet.')
  })

  it('falls back to local HTML download when popup is blocked', () => {
    const createObjectURL = vi.fn(() => 'blob:gradex-report')
    const revokeObjectURL = vi.fn()
    const click = vi.fn(); const remove = vi.fn()
    const anchor = { href: '', download: '', click, remove } as any
    const appendChild = vi.fn()
    const open = vi.fn(() => null)
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    vi.stubGlobal('window', { open, setTimeout: vi.fn() } as any)
    vi.stubGlobal('document', { createElement: vi.fn(() => anchor), body: { appendChild } } as any)
    const result = openAcademicReport([makeSubject()], settings)
    expect(result).toBe('downloaded-html')
    expect(click).toHaveBeenCalledOnce()
    expect(anchor.download).toContain('gradex-academic-report-')
  })
})

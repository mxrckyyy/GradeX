import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Field, Input, Select } from './ui'

describe('Field accessibility wiring', () => {
  it('associates hint with control via aria-describedby', () => {
    const html = renderToStaticMarkup(
      <Field label="Units" htmlFor="units" hint="Number of units">
        <Input id="units" />
      </Field>,
    )
    expect(html).toContain('for="units"')
    expect(html).toContain('id="units-hint"')
    expect(html).toContain('aria-describedby="units-hint"')
    expect(html).not.toContain('aria-invalid')
  })

  it('associates error with control and marks invalid', () => {
    const html = renderToStaticMarkup(
      <Field label="Units" htmlFor="units" error="Units are required">
        <Input id="units" />
      </Field>,
    )
    expect(html).toContain('id="units-error"')
    expect(html).toContain('role="alert"')
    expect(html).toContain('aria-describedby="units-error"')
    expect(html).toContain('aria-invalid="true"')
  })

  it('includes both hint and error ids when both exist', () => {
    const html = renderToStaticMarkup(
      <Field label="Units" htmlFor="units" hint="Helpful hint" error="Units are required">
        <Input id="units" />
      </Field>,
    )
    expect(html).toContain('id="units-hint"')
    expect(html).toContain('id="units-error"')
    expect(html).toContain('aria-describedby="units-hint units-error"')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('Helpful hint')
    expect(html).toContain('Units are required')
  })

  it('preserves existing aria-describedby and appends field description', () => {
    const html = renderToStaticMarkup(
      <Field label="Target" htmlFor="target" hint="Used for estimate">
        <Input id="target" aria-describedby="external-note" />
      </Field>,
    )
    expect(html).toContain('aria-describedby="external-note target-hint"')
  })

  it('does not leave stale invalid state when no error exists', () => {
    const html = renderToStaticMarkup(
      <Field label="Name" htmlFor="name">
        <Input id="name" />
      </Field>,
    )
    expect(html).not.toContain('aria-invalid')
    expect(html).not.toContain('aria-describedby')
  })

  it('works with select controls', () => {
    const html = renderToStaticMarkup(
      <Field label="Model" htmlFor="model" hint="Pick one">
        <Select id="model"><option value="a">A</option></Select>
      </Field>,
    )
    expect(html).toContain('aria-describedby="model-hint"')
    expect(html).toContain('<select')
  })

  it('dedupes when caller already provides the generated hint id', () => {
    const html = renderToStaticMarkup(
      <Field label="Target" htmlFor="sim-target" hint="Used for estimate">
        <Input id="sim-target" aria-describedby="sim-target-hint" />
      </Field>,
    )
    expect(html).toContain('aria-describedby="sim-target-hint"')
    expect(html).not.toContain('aria-describedby="sim-target-hint sim-target-hint"')
  })

  it('preserves distinct caller description ids and appends field ids once in order', () => {
    const html = renderToStaticMarkup(
      <Field label="Units" htmlFor="units" hint="Helpful hint" error="Units are required">
        <Input id="units" aria-describedby="external-a external-b" />
      </Field>,
    )
    expect(html).toContain('aria-describedby="external-a external-b units-hint units-error"')
  })

  it('keeps generated description ids unique across multiple fields without htmlFor', () => {
    const html = renderToStaticMarkup(
      <div>
        <Field label="First" hint="Hint one"><Input id="first" /></Field>
        <Field label="Second" hint="Hint two"><Input id="second" /></Field>
      </div>,
    )
    const matches = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map((m) => m[1])
    expect(matches).toHaveLength(2)
    expect(matches[0]).not.toBe(matches[1])
    expect(html).toContain('Hint one')
    expect(html).toContain('Hint two')
  })

  it('preserves caller-provided aria-invalid when there is no field error', () => {
    const html = renderToStaticMarkup(
      <Field label="Name" htmlFor="name">
        <Input id="name" aria-invalid={true} />
      </Field>,
    )
    expect(html).toContain('aria-invalid="true"')
  })
})

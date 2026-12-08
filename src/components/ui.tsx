import { Children, cloneElement, isValidElement, useEffect, useId, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes } from 'react'
import { X } from 'lucide-react'
import { cn } from '../lib/utils'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'md' | 'sm' | 'icon'
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'btn',
        variant === 'primary' && 'btn-primary',
        variant === 'secondary' && 'btn-secondary',
        variant === 'ghost' && 'btn-ghost',
        variant === 'danger' && 'btn-danger',
        size === 'sm' && 'btn-sm',
        size === 'icon' && 'btn-icon',
        className,
      )}
      {...props}
    />
  )
}

type CardProps = HTMLAttributes<HTMLDivElement> & { children: ReactNode }
export function Card({ className, children, ...props }: CardProps) {
  return <div className={cn('card', className)} {...props}>{children}</div>
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h2 className="section-title" style={{ marginTop: eyebrow ? 4 : 0 }}>{title}</h2>
        {subtitle ? <p className="muted" style={{ margin: '4px 0 0', fontSize: 14 }}>{subtitle}</p> : null}
      </div>
      {action ? <div style={{ flexShrink: 0 }}>{action}</div> : null}
    </div>
  )
}

export function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode }) {
  const generatedId = useId()
  const baseId = htmlFor ?? `field-${generatedId.replace(/:/g, '')}`
  const hintId = hint ? `${baseId}-hint` : undefined
  const errorId = error ? `${baseId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  const childArray = Children.toArray(children)
  const control = childArray.length === 1 && isValidElement(childArray[0]) ? childArray[0] as ReactElement<Record<string, unknown>> : null
  const mergedDescribedBy = [control?.props['aria-describedby'] as string | undefined, describedBy]
    .filter(Boolean)
    .flatMap((value) => String(value).trim().split(/\s+/))
    .filter((value, index, arr) => value.length > 0 && arr.indexOf(value) === index)
    .join(' ') || undefined
  const enhancedChild = control
    ? cloneElement(control, {
        'aria-describedby': mergedDescribedBy,
        'aria-invalid': error ? true : control.props['aria-invalid'],
      })
    : children

  return (
    <div className="field">
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {enhancedChild}
      {hint ? <div className="field-hint" id={hintId}>{hint}</div> : null}
      {error ? <div className="field-error" role="alert" id={errorId}>{error}</div> : null}
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('input', props.className)} {...props} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('input', props.className)} {...props} />
}

export function ProgressBar({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, max === 0 ? 0 : (value / max) * 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${pct.toFixed(0)}%`}
    >
      <div style={{ height: 6, borderRadius: 999, background: '#2a2334', overflow: 'hidden' }} aria-hidden="true">
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #8B5CF6, #A78BFA)' }} />
      </div>
    </div>
  )
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const lastFocused = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    lastFocused.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const panel = panelRef.current
    const focusables = () => panel?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []
    const first = focusables()[0]
    ;(first ?? panel)?.focus()
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); return }
      if (e.key !== 'Tab') return
      const items = Array.from(focusables()).filter((el) => !el.hasAttribute('disabled'))
      if (items.length === 0) { e.preventDefault(); panel?.focus(); return }
      const firstEl = items[0]
      const lastEl = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && active === firstEl) { e.preventDefault(); lastEl.focus() }
      else if (!e.shiftKey && active === lastEl) { e.preventDefault(); firstEl.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      lastFocused.current?.focus()
    }
  }, [open])

  if (!open) return null
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={onClose} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'rgba(5,4,10,0.72)' }} />
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} tabIndex={-1} className="card" style={{ position: 'relative', width: '100%', maxWidth: 560, maxHeight: 'calc(100dvh - 32px)', overflow: 'auto', padding: 20, outline: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <h3 id={titleId} style={{ margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700 }}>{title}</h3>
            {description ? <p id={descriptionId} className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>{description}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" title="Close" className="btn btn-ghost btn-icon" style={{ margin: -8 }}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
        {footer ? <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap' }}>{footer}</div> : null}
      </div>
    </div>
  )
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div className="card" style={{ padding: 28, textAlign: 'center' }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(139,92,246,0.12)', border: '1px solid rgba(139,92,246,0.2)', margin: '0 auto 14px' }} />
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{title}</h3>
      <p className="muted" style={{ margin: '8px auto 0', maxWidth: 420, fontSize: 14 }}>{message}</p>
      {action ? <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>{action}</div> : null}
    </div>
  )
}

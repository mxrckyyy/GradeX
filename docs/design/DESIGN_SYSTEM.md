# Design System — Gradex (Phase 1 Proposal)

> Visual reference: see `docs/design/references/README.md` for the primary reference image location and usage rules. Primary reference (verified): `docs/design/references/Gradex UI.png` (PNG, 4260×1808). Inspect before Phase 2 visual implementation.

## 1. Brand
- **Name:** Gradex
- **Tagline:** Grades. Progress. Simplified.
- **Tone:** calm, precise, supportive, academic, premium.

## 2. Tokens

### Color
```css
:root {
  --color-bg: #090810;
  --color-bg-elevated: #100E19;
  --color-surface: #15121E;
  --color-surface-muted: #1B1625;
  --color-surface-overlay: rgba(21,18,30,0.92);
  --color-text: #F5F3FA;
  --color-text-secondary: #9690A5;
  --color-text-muted: #7D86A5;
  --color-accent: #8B5CF6;
  --color-accent-soft: #A78BFA;
  --color-accent-strong: #6D28D9;
  --color-accent-glow: rgba(139,92,246,0.22);
  --color-border: #292438;
  --color-border-strong: #3A3150;
  --color-focus: #A78BFA;
  --color-success: #4ADE80;
  --color-warning: #FBBF24;
  --color-danger: #FF6B6B;
  --color-on-accent: #FFFFFF;
}
```

### Typography
- Font (proposed): `"Plus Jakarta Sans", "DM Sans", system-ui, -apple-system, sans-serif` (confirm license/availability in Phase 2).
- Numeric display: tabular numerals (`font-variant-numeric: tabular-nums`).
- Scale: 44/50 hero, 28/34 title, 20/26 section, 16/24 body, 13/18 label/caption, 12/16 small.

### Spacing
`4 / 8 / 12 / 16 / 24 / 32 / 48 / 64` px.

### Radius
`8` (small controls), `12` (inputs/buttons), `16` (cards), `20` (large cards/hero), `999` (pill/chips). One system; no random values.

### Shadow / glow
- Default: none or very subtle border.
- Floating nav: soft shadow + accent glow (`0 8px 24px rgba(0,0,0,0.35), 0 0 0 1px rgba(139,92,246,0.18)`).
- Hero card: subtle glow only; no neon.

### Motion
- Durations: 120ms (fast), 200ms (standard), 320ms (emphasis).
- Easing: `cubic-bezier(0.2, 0, 0, 1)`.
- Respect `prefers-reduced-motion: reduce`.

## 3. Core components

### App shell
- Mobile: top content area + floating bottom nav.
- Desktop: centered max-width content (1120px), same nav pattern or adapted only with approval.
- Safe-area padding for installed PWA.

### Primary navigation (responsive)
- 4 items: Home, Subjects, Progress, Profile.
- **Mobile:** floating bottom nav (per primary reference). Icon above label; active = accent icon/label + subtle active pill/glow; translucent dark pill, border.
- **Desktop:** clean side navigation layout with same destinations; active state clear; no forced floating mobile nav on large screens.
- Keyboard reachable; `aria-current="page"` (or equivalent) for active route.

### Hero grade card
- Gradient surface (`#8B5CF6`→`#6D28D9` or tuned to reference).
- Label ("Overall GWA"), large grade value, supporting caption (graded count / status).
- Compact padding (24px), radius 20px.

### Stat card
- Surface card, label + value. Used for subject/graded/pending counts.

### Subject card
- Name, units/meta, current grade, progress bar.
- Entire card tappable (button/link semantics).
- Right-side grade badge uses accent-soft on subtle accent tint.

### Section header
- Title + optional subtitle/action.

### Form field
- Label (visible), input, helper, error.
- Error text: specific, actionable; field gets `aria-invalid` and `aria-describedby`.

### Buttons
- Primary: accent fill, white text.
- Secondary: surface/border.
- Ghost: transparent.
- Danger: red, used only for destructive actions.
- States: hover, active, focus-visible, disabled, loading.

### Dialog / confirmation
- Title states consequence ("Delete subject \"Math\"? This cannot be undone.").
- Buttons name actions ("Delete subject" / "Cancel"). No Yes/No.
- Restore preview shown before destructive replace.

### Empty state
- Icon/illustration minimal (optional), title, explanation, primary action.
- Distinct copy for first-use vs no-results.

### Chart (Progress)
- Simple bar/column chart with labels and values.
- Text summary alongside; not color-only.
- Responsive; no clipped labels.

## 4. Content rules
- Use plain language.
- Button labels are verbs: "Add subject", "Save changes", "Create backup".
- Errors say what happened and what to do.
- No jargon like "NaN", "undefined", "Error 500" in UI.
- Keep TagnaGrado name out of product UI.

## 5. Iconography
- Simple line icons, consistent stroke (1.5–2px), consistent size (20–24px).
- Icons support text labels; no icon-only primary navigation.
- No emoji as icons.

## 6. Do / Don't
- **Do** use tokens, align numbers, keep surfaces calm, make actions obvious.
- **Don't** add random gradients, oversized shadows, decorative charts, or generic SaaS blocks.
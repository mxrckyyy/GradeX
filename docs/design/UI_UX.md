# UI/UX Design Constitution — Gradex

> Status: **Phase 1 proposal (requires Approval 1).** No UI implementation has been started.
> Skills read and applied as guidance for this spec: `designing-frontend-interfaces`, `designing-user-experience`, `building-accessible-interfaces`, `reviewing-interface-quality` (see `OPENCODE_DESIGN_TOOLING.md`).

## A. Design identity

Gradex should feel:

- **Premium** — intentional spacing, restrained surfaces, confident typography.
- **Minimal** — only necessary UI; no decorative clutter.
- **Modern** — current web/PWA patterns, crisp hierarchy, subtle depth.
- **Academic** — grades, progress, and subjects are the focus; data is readable at a glance.
- **Data-focused** — numbers are prominent, aligned, and easy to compare.
- **Professional** — calm, trustworthy, not playful or gimmicky.
- **Mobile-first** — designed for one-handed phone use first, then scaled up.

It must closely follow the supplied reference image (see Section B). The reference is the primary visual specification.

## B. Reference analysis

### Reference source (verified)
- **Primary visual reference (present/verified):** `docs/design/references/Gradex UI.png` (PNG, 4260 × 1808 px, 974,261 bytes). Decoded successfully during verification. This is the primary visual reference for Gradex. See `docs/design/references/README.md` for usage rules.
- Previous `primary-ui-reference.webp` expectation removed; the actual PNG asset contract is adopted.
- Candidate reference images also located earlier in Downloads (read-only): `C:\Users\john marc comeros\Downloads\tagna inspo ui.png` and `C:\Users\john marc comeros\Downloads\tagnagrado inspo ui.png` (same dimensions). The in-project verified PNG is the authoritative reference going forward.
- **Inspection limitation (honest):** pixel-level visual measurement was not performed by the model in this run (image input not supported). The PNG file itself was verified as present/readable (format/dimensions/decoding). **Before Phase 2 visual implementation, inspect the actual image and measure/tune visual values against it; do not invent exact colors/dimensions without measurement.**

### Observed / described characteristics (from prompt + legacy tokens)

| Area | Observed/described (to confirm visually) | Confidence |
|---|---|---|
| Background | Almost-black with dark navy undertones; subtle ambient purple lighting. Legacy tokens: `#0A0811` background, `#0F0C18` elevated. | Medium (prompt + legacy) |
| Surfaces | Dark cards (`#17131F`/`#15121E` range), restrained borders (`#292135`/`#292438`). | Medium |
| Accent | Vibrant purple/violet primary (`#864BFF` legacy, `#8B5CF6` prompt proposal), soft violet `#A07AFF`. | Medium |
| Gradients | Purple gradient on overall-grade/hero card (legacy home uses `#8A52FF`→`#4A239D`). Subtle, not neon. | Medium |
| Cards | Dark surfaces, restrained borders, compact padding, consistent radii; not every section is an oversized card. | High (prompt) |
| Typography | Large bold page titles, prominent numerical grades, compact section headings, small supporting labels, readable form fields, consistent weights, proper numerical alignment. | High (prompt) |
| Grade hierarchy | Hero grade is the dominant number; subject grades secondary; metadata tertiary. | High |
| Progress indicators | Thin track + filled bar; purple fill; muted track. Legacy: 6px track, pill radius. | Medium |
| Bottom nav | Floating pill, dark translucent surface, subtle border, purple ambient glow, 4 destinations, icon above label, clear active state, safe-area handling. Legacy: 68px height, pill radius, gradient bg. | High (prompt+legacy) |
| Icon proportions | Simple line icons, consistent stroke/size, icon above label in nav. | Medium |
| Ambient effects | Subtle purple glow around selected surfaces; no excessive neon. | High (prompt) |
| Visual density | Compact mobile-first; tight but readable; avoids oversized empty spaces. | High |

### Measured vs proposed
- **Measured (from legacy code, read-only):** token values listed in "Legacy reference tokens" below; layout patterns (68px nav, 6px progress bar, radii 8/12/16/20/pill).
- **Proposed for Gradex:** Section C/D/E tokens. These are starting values; Phase 2 must tune against the actual reference PNG.
- **Unverified until Phase 2:** exact font family used in reference, exact gradient stops/angles, exact shadow/glow values, exact spacing pixels in the PNG.

## C. Color tokens (semantic)

No arbitrary one-off colors. All UI colors must map to tokens.

| Token | Proposed value | Use |
|---|---|---|
| `--color-bg` | `#090810` | Page background |
| `--color-bg-elevated` | `#100E19` | Elevated page areas / subtle sections |
| `--color-surface` | `#15121E` | Cards, panels |
| `--color-surface-muted` | `#1B1625` | Secondary surfaces, inputs |
| `--color-surface-overlay` | `rgba(21,18,30,0.92)` | Floating nav / overlays |
| `--color-text` | `#F5F3FA` | Primary text |
| `--color-text-secondary` | `#9690A5` | Secondary text |
| `--color-text-muted` | `#7D86A5` | Tertiary/meta |
| `--color-accent` | `#8B5CF6` | Primary accent (buttons, active, links) |
| `--color-accent-soft` | `#A78BFA` | Accent text/icons on dark |
| `--color-accent-strong` | `#6D28D9` | Gradient end / pressed |
| `--color-accent-glow` | `rgba(139,92,246,0.22)` | Ambient glow/border tint |
| `--color-border` | `#292438` | Default borders |
| `--color-border-strong` | `#3A3150` | Emphasis borders |
| `--color-focus` | `#A78BFA` | Focus ring (must be visible on dark bg) |
| `--color-success` | `#4ADE80` | Success/pass |
| `--color-warning` | `#FBBF24` | Warning/near-target |
| `--color-danger` | `#FF6B6B` | Error/failing/destructive |
| `--color-on-accent` | `#FFFFFF` | Text on accent/gradient |

**Contrast rules (WCAG 2.2 AA):** body text on `--color-bg`/`--color-surface` must be >= 4.5:1; large text/UI boundaries >= 3:1; focus indicator >= 3:1 against adjacent colors. Verify with computed values during Phase 2 (do not estimate).

## D. Typography

Use a deliberate pairing (not default Inter/Roboto/system for display). Proposed direction: a clean geometric sans for UI (e.g. Plus Jakarta Sans / DM Sans / Sora — confirm availability/licensing in Phase 2) with tabular numerals for grades. Final choice requires Approval 2.

| Role | Size / line | Weight | Use |
|---|---|---:|---|
| Display / hero grade | 44/50 | 700 | Overall GWA / key grade number |
| Page title | 28/34 | 700 | Screen titles |
| Section title | 20/26 | 600 | Section headings |
| Body | 16/24 | 400 | Default text |
| Body strong | 16/24 | 600 | Emphasis, values |
| Label | 13/18 | 600 | Field labels, badges |
| Caption / meta | 13/18 | 400 | Supporting text |
| Small | 12/16 | 400/500 | Dense meta only when needed |

**Numeric rules:** grade/percentage numbers use `font-variant-numeric: tabular-nums` (or a mono/tnum font feature) for alignment in lists/tables. Never use `type="number"` spinners for scores.

## E. Layout and spacing

### Spacing scale (px, single base)
`4, 8, 12, 16, 24, 32, 48, 64` (tokens: xs/sm/md/lg/xl/2xl/3xl/4xl). No in-between values.

### Layout rules
- Page horizontal padding: 16px mobile, 24px tablet, 32px desktop (max content width 1120px, centered).
- Card padding: 16–24px depending on density; compact cards 16px.
- Section spacing: 24–32px between major sections; 8–12px within groups.
- Grid: single column mobile; 2-column cards/tablet where useful; desktop uses max-width + multi-column for dashboard/analytics.

### Breakpoints (responsive behavior must be evaluated at each)
- **320–374px** (small phones): single column, compact padding (16px), no horizontal overflow, nav labels may tighten.
- **375–430px** (common phones): primary design target; floating bottom nav.
- **431–767px** (large phones/small tablets): same layout with more breathing room.
- **768–1023px** (tablets): 2-column content areas, side margins increase.
- **1024px+** (desktop): centered max-width content; bottom nav may remain as floating pill or adapt to top/side nav only if approved (default: keep consistent pattern, centered).

## F. Component standards

| Component | Standards |
|---|---|
| Buttons | Primary (accent fill), secondary (surface/border), ghost, danger. Min 44px touch height. Visible focus ring. Disabled/readable. Loading preserves width. Labels name the action (not "OK/Submit"). |
| Cards | Dark surface, 1px border, radius 16–20px (one system), compact padding. No oversized shadow. |
| Inputs | Label above, always visible. Helper/error text below. 44px min height. Correct `type/inputmode/autocomplete`. No placeholder-as-label. |
| Selectors | Native/select-like with visible label; radio/segmented for small option sets (grading scale). |
| Progress bars | 6–8px track, pill radius, accent fill, muted track. Include text value for accessibility (not color-only). |
| Navigation | Floating bottom pill (mobile primary). 4 destinations max in bar. Icon + label. Clear active state. Safe-area inset padding. Keyboard/focus reachable. |
| Dialogs / sheets | Use for confirmations/destructive actions and quick add flows only when appropriate. Focus trapped, Esc closes, focus returns. No `window.confirm`. |
| Charts | Simple, readable, color+label/values (not color-only). Accessible data table/summary alternative. |
| Empty states | Distinct first-use / no-results / cleared. Explain + primary action. Never just "No data." |
| Loading states | Skeletons matching real layout (no blank screen). No spinner for <100ms. |
| Error states | What happened + what to do + retry/control. No raw codes/stack traces. Preserve user input. |

## G. Navigation

### Confirmed primary destinations (Approval 1 pending)
1. **Home** — dashboard (GWA/overall, summary stats, recent/priority subjects)
2. **Subjects** — subject list and entry to details/create
3. **Progress** — analytics/insights
4. **Profile** — local preferences, grading settings, backup access, app info (no account/cloud functionality)

Rationale: matches reference's 4-item nav and legacy tab model (Home/Subjects/Progress/Settings) while using "Profile" for the 4th destination. Final icons require Phase 2 visual refinement.

**Responsive navigation (confirmed):** mobile = floating bottom navigation (per primary reference). Desktop = clean side navigation layout with same destinations; do not force mobile floating nav onto large desktop screens.

Secondary navigation: back button/header, in-page section anchors where needed, deep-linkable routes (web).

## H. Responsive design

- Mobile-first single column; no horizontal scroll at any supported width.
- Touch targets >= 44px (WCAG 2.2 minimum 24px; design for 44px).
- Bottom nav accounts for safe-area inset and on-screen keyboard.
- Tables/lists: on small screens use stacked cards/rows; on desktop allow table layout.
- Charts: responsive width, readable labels, no clipped axes.
- Test at: 320, 375, 390, 430, 768, 1024, 1440 widths.

## I. Accessibility (WCAG 2.2 AA target)

Follow `building-accessible-interfaces`:

- Semantic HTML landmarks (`header`, `nav`, `main`, `footer`) and one `<h1>` per page.
- Logical heading order; no skipped levels.
- Keyboard operable: Tab/Shift+Tab, Enter/Space, Esc for dialogs. No traps.
- Visible focus (`:focus-visible`) with >=3:1 contrast; never remove outline without replacement.
- Labels for every input; errors associated via `aria-describedby`; `aria-invalid` on invalid fields.
- Color not the only signal (grades/status/progress include text/icons).
- Contrast: text 4.5:1, large text/UI 3:1.
- Touch targets >=24px minimum, 44px recommended.
- `prefers-reduced-motion` respected; no flashing >3/sec.
- Charts/dialogs/progress have accessible names and text alternatives.

## J. Anti-generic-design rules

Prohibit:

- Generic blue SaaS dashboards / default Tailwind/shadcn look shipped unconfigured.
- Excessive cards or card-everything layouts.
- Random/mixed border radii.
- Excessive glassmorphism or blur.
- Excessive neon/glow (glow is subtle and purposeful only).
- Random gradients (only approved hero/accent gradient use).
- Inconsistent spacing/icon sizing.
- Unnecessary charts or decorative elements without purpose.
- Oversized empty spaces that harm density/readability.
- "AI slop" tells (generic hero + 3 identical cards, emoji icons, arbitrary shadows, decorative badges).

## K. Approval rules

- No functionality before the actual UI is approved (Approval 2).
- Phase 1 output is specification only; it does not imply UI approval.
- Any deviation from this constitution requires explicit user approval and documentation in `PHASE_1_DESIGN_DECISIONS.md` / change log.

## L. Confirmed product decisions (recorded)
- Philippine grading scale: **store-only in v1** (no transmutation implementation; architecture open for future support).
- What-If Simulator: **included in v1** as dedicated planning screen (Phase 2 sample-data UI; calculations later).
- Templates: **included in v1** (view/manage; sample data in Phase 2).
- 4th nav: **Profile** (local-only).
- Desktop nav: **responsive** (floating bottom mobile, clean side nav desktop).
- Project root: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`.
- V1 scope: confirmed as listed in `PHASE_1_APPROVAL_RECORD.md`.

## Legacy reference tokens (read-only, TagnaGrado)

Captured from `C:\Users\john marc comeros\TagnaGrado\src\theme\tokens.ts` for comparison only (not copied as Gradex identity):

- primary `#864BFF`, primarySoft `#A07AFF`, background `#0A0811`, surface `#17131F`, border `#292135`, text `#F3F4FF`, textSecondary `#A7ADC7`.
- radii 8/12/16/20/pill; spacing 4/8/12/16/24/32/48.
- These informed the Gradex starting palette but Gradex tokens are owned by this document.

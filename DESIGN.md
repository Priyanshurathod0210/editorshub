---
version: alpha
name: Expo-design-analysis
description: A React Native developer-platform whose marketing site reads like a quietly-confident infrastructure brand. The base canvas is pure white with a soft sky-blue gradient atmospheric wash behind the hero; near-black ink (`#171717`) carries body and display alike. The single brand voltage is **pure black** (`#000000`) for primary CTAs, minimal and editorial-feeling, paired with a small blue text-link accent (`#0d74ce`) reserved for inline body links. Type pairs Inter at modest weights (display 600, body 400) with JetBrains Mono on every code surface. The brand's strongest visual signature is the **device-mockup hero**: a centered MacBook + iPhone composite showing real Expo dev surfaces, over the gradient sky wash.

colors:
  primary: "#000000"
  primary-active: "#1a1a1a"
  text-link: "#0d74ce"
  text-link-secondary: "#476cff"
  ink: "#171717"
  body: "#60646c"
  body-strong: "#171717"
  muted: "#999999"
  muted-soft: "#cccccc"
  hairline: "#f0f0f3"
  hairline-soft: "#f5f5f7"
  hairline-strong: "#dcdee0"
  canvas: "#ffffff"
  canvas-soft: "#fafafa"
  surface-card: "#ffffff"
  surface-strong: "#f0f0f3"
  surface-dark: "#171717"
  surface-dark-elevated: "#1a1a1a"
  on-primary: "#ffffff"
  on-dark: "#ffffff"
  on-dark-soft: "#b0b4ba"
  gradient-sky-light: "#cfe7ff"
  gradient-sky-mid: "#a8c8e8"
  accent-warning: "#ab6400"
  accent-preview: "#8145b5"
  accent-link-bright: "#47c2ff"
  semantic-error: "#eb8e90"
  semantic-success: "#16a34a"

typography:
  display-mega:
    fontFamily: "'Inter', -apple-system, system-ui, sans-serif"
    fontSize: 64px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -1.92px
  display-xl:
    fontFamily: "'Inter', sans-serif"
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -1.44px
  display-lg:
    fontFamily: "'Inter', sans-serif"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -1.08px
  display-md:
    fontFamily: "'Inter', sans-serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.84px
  display-sm:
    fontFamily: "'Inter', sans-serif"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.5px
  title-md:
    fontFamily: "'Inter', sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  title-sm:
    fontFamily: "'Inter', sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0
  body-md:
    fontFamily: "'Inter', sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-sm:
    fontFamily: "'Inter', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  caption:
    fontFamily: "'Inter', sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0
  caption-uppercase:
    fontFamily: "'Inter', sans-serif"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.88px
    textTransform: uppercase
  code:
    fontFamily: "'JetBrains Mono', 'Fira Code', monospace"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  button:
    fontFamily: "'Inter', sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: 0
  nav-link:
    fontFamily: "'Inter', sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  none: 0px
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  xxl: 24px
  pill: 9999px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  base: 16px
  md: 20px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 96px

components:
  top-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.nav-link}"
    height: 64px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: 10px 18px
    height: 40px
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
  button-secondary:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: 9px 17px
    height: 40px
  button-tertiary-text:
    backgroundColor: transparent
    textColor: "{colors.text-link}"
    typography: "{typography.button}"
  hero-band:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.display-mega}"
    padding: 96px
  device-mockup-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: 0
  feature-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.title-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  feature-card-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    typography: "{typography.title-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  workflow-step-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.body}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 20px
  workflow-step-icon:
    backgroundColor: "{colors.surface-strong}"
    rounded: "{rounded.md}"
    size: 32px
  code-block:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    typography: "{typography.code}"
    rounded: "{rounded.lg}"
    padding: 20px
  ide-mockup-card:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.lg}"
    padding: 0
  pricing-tier-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  pricing-tier-featured:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.on-dark}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 32px
  text-input:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.ink}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 12px 16px
    height: 44px
  badge-pill:
    backgroundColor: "{colors.surface-strong}"
    textColor: "{colors.ink}"
    typography: "{typography.caption-uppercase}"
    rounded: "{rounded.pill}"
    padding: 4px 10px
  ecosystem-tile:
    backgroundColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    size: 64px
  cta-band:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.display-lg}"
    padding: 96px
  testimonial-card:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.body}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 24px
  footer-light:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.body}"
    typography: "{typography.body-sm}"
    padding: 64px 48px
  footer-link:
    backgroundColor: transparent
    textColor: "{colors.body}"
    typography: "{typography.body-sm}"
---

## Night: the current platform system (2026-10-05)

> **This section supersedes everything below it for the platform** (Sundown and the Expo-style
> spec are kept as history). Priyanshu, 2026-10-05: the dashboard looked "vibe coded"; he asked
> for real scroll mechanics, a cursor- and scroll-interactive landing page that is beautiful but
> minimal, a minimal and professional dashboard in the same vibe, a wide geometric display face
> (his reference: a "Seamless integrations." heading), liquid glass wherever possible, and icons
> with real-time depth.

**Idea.** An edit bay at night. The chrome is near-black and quiet so the only colour on a page is
the work (footage, thumbnails, a client's frame), the way an edit suite is dark so the picture is
the brightest thing in the room. One accent: the record red of the wordmark's full stop, used only
for "live" and "needs you" signals.

**Colour** (tokens in `frontend/app/globals.css`; names kept from the first systems so every screen
re-themes from one place):

| Role | Token | Value |
|---|---|---|
| Ground, cards' base | `canvas` (= `canvas-soft`) | #0b0b0c |
| Deeper panels / raised surfaces | `night`, `surface-dark` / `surface`, `surface-strong` | #050506, #08080a / #121214, #19191c |
| Type: ink, body, muted | `ink` (= `paper`, `primary`), `body`, `muted` | #f2f2f3, #9d9da6, #6b6b74 |
| Lines | `hairline-soft`, `hairline`, `hairline-strong` | white at 4.5%, 7.5%, 13% |
| The one accent (record light) | `rec` | #ff3b30 |
| Status, tuned for a dark ground | `success`, `warning`, `preview`, `error` / `error-ink` | #3ddc84, #ffb547, #b79cff, #ff6b61 / #ff7b72 |

Primary buttons are white capsules with dark labels; secondary buttons are glass capsules. Editor
sites (`[data-site]`) keep the browser's light defaults: the platform's `color-scheme: dark`,
scrollbars and type never reach a template.

**Type.** Mona Sans at its expanded width (`font-stretch: 125%`, weight 560, tight tracking) for
display and the wordmark; its `wght` and `wdth` axes also animate under the cursor on the landing
page. Inter for interface text (`cv11`, `ss03`). JetBrains Mono for timecodes, invoice numbers and
money in tables, always with tabular figures.

**Surfaces and depth.**
- `card`: a lit slab, not a shadowed box. A faint top-lit fill and a 1px rim drawn as a conic
  gradient whose bright side faces the page light (`--la`, `--li`). In the dashboard every card's
  rim follows the cursor (`LitSurfaces` in `components/dash/chrome.tsx`).
- `glass`: liquid glass for chrome that floats over moving content (the marketing nav, the
  dashboard top bar, the phone tab bar, the command palette, the floating notes in the hero). In
  Chromium the backdrop is refracted through a displacement map computed for that element's exact
  size and corner radius (`lib/glass`: a convex bevel, Snell's law, chromatic dispersion); other
  browsers get frosted glass. The rim and a specular spot are shaded live from the page light.
- Depth icons (`components/icons/depth-icon.tsx`): each glyph is a contact shadow, an extruded
  body, a lit face and a glint, optionally on a glass plate, shaded every frame from the same light
  as the glass. Used for section headers, empty states and key figures; plain line icons
  (`Icon`) everywhere dense.
- One light for the whole page (`lib/motion/pointer#getLight`): it trails the cursor on a spring,
  rests top left on touch, and every rim, glint and shadow agrees with it.

**Two rules for refracting glass** (both found the hard way in Chromium):
1. It paints nothing outside its own box. Chromium anchors a `backdrop-filter: url()` filter at the
   corner of the element's ink overflow, so an outer shadow, an outline or a child poking out to
   the left or top shifts the refraction off the glass and leaves an unfiltered band
   (`lib/glass/overflow.ts`; a development warning catches it). Drop shadows come from a sibling
   (`.cmdk-shade`, `.dash-bar-shade`).
2. No ancestor may have opacity below 1, a filter, clip-path, mask or blend mode, even while
   animating: it becomes the glass's backdrop root and the glass stops seeing the page. Fades go on
   the glass itself or on siblings.

**Motion** (all hand-rolled, no libraries; `prefers-reduced-motion` gets the same content, still):
- One `requestAnimationFrame` loop (`lib/motion/ticker.ts`) with read, update and write phases, so
  nothing forces layout mid-frame; it sleeps when idle or hidden.
- A scroll engine (`lib/motion/scroll.ts`) that keeps native scrolling (sticky, anchors, find,
  keyboard and screen readers all work) and only smooths the mouse wheel, frame-rate independent;
  scroll scenes (`lib/motion/scenes.ts`) map scroll to 0..1 progress from cached layout.
- Springs and easing in `lib/motion/math.ts`, unit-tested.
- Landing: one continuous scroll-driven shot (the record dot opens into the review player and the
  scroll becomes the playhead through six chapters, with WebGL footage graded by the story), a
  cursor lens of real glass over the headline, the billing rule as a month you scrub, an
  editorial feature index, a 3D cover-flow of live templates you can scroll or throw, and a closing
  line whose letters respond to the cursor through the font's own axes. Custom cursor on mouse
  only.
- Dashboard: minimal. Motion is feedback and navigation only: the selection lens flows between
  places on underdamped springs (it stretches along its path and settles), figures count up once,
  rims follow the light, the command palette opens with a short rise. No decorative fade-ins.

**Dashboard principles.** It is where the professional work happens, so it is calm and precise: a
floating glass sidebar and top bar, one primary action per view, tabular figures right-aligned,
state shown by words and badges as well as colour, everything reachable by keyboard (`Ctrl K`
opens the command palette: every screen, every client, and actions like a new delivery or copying
the site link). On phones a glass tab bar holds the four daily places plus "More".

**Building blocks.** `PageHeader`, `Section` (optional depth icon), `Field`, `EmptyState`, `Stat`,
`StatusBadge` in `components/ui.tsx`; `Segmented` (views as links with a sliding lens),
`CommandPalette`, `TopBar`, `SideGlass` in `components/dash`; `Glass` / `useGlass`; classes `btn*`,
`input`, `card`, `card-dark`, `badge*`, `table`, `seg`, `pick` (a choice as a tile), `note*`
(inline notices), `meter` (a quantity against a limit).

**Screens and their stylesheets (2026-10-05).** Each group of screens has one stylesheet whose
classes share a prefix, imported by the pages (or the shared component) that need it:

| Group | Stylesheet | Prefix | Also styles |
|---|---|---|---|
| Clients, projects, the editor's review screen | `app/dashboard/clients/clients.css` | `cl-` | `engagement-fields.tsx`, `version-upload.tsx` |
| Invoices, inbox, shop | `app/dashboard/invoices/invoices.css` | `iv-` | `components/invoice-view.tsx` (imports it; also on the portal) |
| Site, work, settings | `app/dashboard/site/site.css` | `st-` | `components/file-upload.tsx` (imports it) |
| Sign in, sign up, code, onboarding | `app/(auth)/auth.css` | `au-` | `components/otp-input.tsx`, `(auth)/horizon.tsx` |
| Client portal | `app/c/[token]/portal.css` | `pt-` | `components/review-player.tsx` (imports it; also on the dashboard) |
| Admin, sample and preview bars, paused site | `app/admin/admin.css` | `ad-` | `components/site-bar.tsx`, `app/s/[site]/paused.tsx` |

Group stylesheets are unlayered, so they beat Tailwind utilities: don't pair a group class that
sets a property with a utility that sets the same one (`print:hidden` on an element whose group
class sets `display` loses; hide it in the group's `@media print` instead).

Shared pieces added with the screens: `.check` (checkbox), `.switch` and `.toggle` (an on/off
setting with its label), `.input-suffix` (an input with a fixed suffix such as the root domain),
`.action-note` (a form's result line), the calm-page classes (`.au-calm*`, in `globals.css` so the
root boundaries don't pull in the auth stylesheet); in `dashboard.css`: `dash-rows` and
`dash-stretch` (rows whose title link stretches over the row, one tab stop per row),
`dash-disclose` (`Disclose` in `ui.tsx`), `dash-split` (a main column with a 340px rail),
`dash-kv` (facts as label and value), `dash-danger` (a quiet place for what can't be undone);
in `ui.tsx`: `Monogram` (`.dash-mono`, in `globals.css`), `Disclose`; and
`components/template-sketch.tsx` (each template's layout sketched in one of its palettes).

Text tokens: `muted` is tertiary text and passes AA on every surface; `faint` is only for the
dimmed half of large display type (D-25). Glass declares `transition-property: none`, so the
reduced-motion rule can't animate a pane's switch to liquid glass; glass that transitions (the
lens) declares its own.

The front door's picture (`(auth)/horizon.tsx`) is the Sundown mark as a landscape: a half sun
breathing on the horizon over water, its reflection following the cursor's light. Canvas 2D on
the shared ticker, paused off screen, one still frame under reduced motion, colours read from
tokens on the canvas.

## Sundown: the platform system (2026-10-04)

> Superseded by Night (above) on 2026-10-05.

> **This section supersedes everything below it for the platform.** The Expo-style spec that
> follows is kept as history. Priyanshu asked for the landing page and the whole dashboard to be
> "as interactive and beautiful as the templates", so the template design bar now applies here.

**Idea.** Dailies are watched at the end of the day. The brand is the Sundown mark (a D laid on
its side as a setting sun over three horizon lines) and the lowercase "dailies" wordmark with a red
record dot as its full stop. Everything else follows from that: night and warm paper, one sundown
accent, the record red reserved for "live"/recording signals.

**Colour** (tokens in `frontend/app/globals.css`, names kept from the first system so every screen
re-themes from one place):

| Role | Token | Value |
|---|---|---|
| Night (dark surfaces, sidebar, hero) | `night` / `surface-dark` | #0d0c0b / #12100e |
| Paper (light canvas) | `paper` / `canvas-soft`, cards `canvas` | #f4efe6, #fcfaf5 |
| Ink / body / muted | `ink`, `body`, `muted` | #16130f, #6a6257, #9a9185 |
| Hairlines | `hairline`, `hairline-strong` | #e7e0d3, #d5cbbb |
| Sundown accent (CTAs on dark, playheads, focus) | `sun` | #ff5a1f |
| Ember (accent on paper: italics, links, numbers) | `ember` | #c23a18 |
| Record red (the wordmark dot, REC lights only) | `rec` | #e8402a |

**Type.** Instrument Serif for display (`.display-*`, italics in ember for the turn of a phrase),
Instrument Sans for UI and the wordmark (700, tight tracking), JetBrains Mono for timecodes, money,
eyebrows, table heads and badges (uppercase, wide tracking).

**Shape and depth.** Small radii (2–8px), hairline rules instead of shadows, tables ruled like an
edit decision list (ink rule under the header). No rounded-card-with-shadow look.

**Motion** (hand-rolled, `frontend/templates/motion-utils.ts` + `Scrub`; no libraries; all of it
off under `prefers-reduced-motion`; loops pause off-screen):
- Landing: a live canvas sunset hero (scroll sets the sun, pointer moves light on the water, the
  clock is the viewer's time as timecode); a pinned scroll story of the delivery loop (upload →
  review → revise → approve → paid → unlock); a drag-to-compare watermark wipe; billing tracks with
  a scroll-driven playhead; the real template samples running in a sideways film strip.
- Buttons: the sundown sweeps in from the left on hover; press scales to 0.98.
- Dashboard: the sidebar playhead springs to the active screen; screens enter with a short rise;
  stat numbers count up once; a scroll-progress line under the top bar; a sun dial that follows the
  editor's time of day. Motion is for navigation and feedback and never blocks input.

**Marks.** `SundownMark`, `RecordWordmark`, `Wordmark` (lockup) in
`frontend/components/wordmark.tsx`; favicon `frontend/app/favicon.ico` + `icon.svg`, app icons
`apple-icon.png` and `public/icons/*`, manifest `app/manifest.ts`.

## Overview (Expo-style spec, superseded)

Expo's marketing site reads like a quietly-confident React-Native developer platform. The base canvas is **pure white** (`{colors.canvas}`: #ffffff) with a soft **sky-blue gradient atmospheric wash** behind the hero band. Near-black ink `{colors.ink}` (#171717) carries body and display alike. The single brand voltage is **pure black** (`{colors.primary}`: #000000) for primary CTAs, minimal and editorial-feeling. A small blue text-link accent (`{colors.text-link}`: #0d74ce) is reserved for inline body links, never as a CTA.

Type runs **Inter** as the single sans family at modest weights (display 600, body 400). JetBrains Mono carries every code surface. No custom typeface, the brand trusts Inter's editorial neutrality.

The brand's strongest visual signature is the **device-mockup hero**: a centered MacBook + iPhone composite showing real Expo dev surfaces (Expo Studio, EAS Build dashboard, the Expo Go simulator), over a sky-blue gradient atmospheric wash. The composite is the page's chrome instead of an illustration.

**Key Characteristics:**
- Pure white canvas with sky-blue gradient atmospheric backdrop in hero only.
- Single primary CTA: pure black pill at `{rounded.md}` (8px), compact developer-tool dialect.
- Text-link blue (`{colors.text-link}`) for inline links only, never on a CTA.
- Inter as the single sans family: no custom display typeface.
- JetBrains Mono on every code surface.
- Device-mockup hero with real Expo product surfaces is the brand chrome.
- Hairline + soft drop depth; no atmospheric brand decoration outside the hero.
- 96px section rhythm.

## Colors

### Brand & Accent
- **Black** (`{colors.primary}`: #000000): Primary CTA fill. Used scarcely.
- **Black Active** (`{colors.primary-active}`: #1a1a1a): Press state.
- **Text Link Blue** (`{colors.text-link}`: #0d74ce): Inline body links inside long-form copy. Scoped narrowly, never on CTAs.
- **Legal Link Blue** (`{colors.text-link-secondary}`: #476cff): Inline links inside legal copy footer.
- **Bright Cyan** (`{colors.accent-link-bright}`: #47c2ff): Used very sparingly inside docs widget links.

### Surface
- **Canvas** (`{colors.canvas}`: #ffffff): Pure white page floor.
- **Canvas Soft** (`{colors.canvas-soft}`: #fafafa): Subtle alternating band.
- **Surface Card** (`{colors.surface-card}`: #ffffff): Pure white card.
- **Surface Strong** (`{colors.surface-strong}`: #f0f0f3): Badges, ecosystem tiles, secondary buttons.
- **Surface Dark** (`{colors.surface-dark}`: #171717): Dark feature cards, code blocks, IDE mockups, featured pricing.
- **Surface Dark Elevated** (`{colors.surface-dark-elevated}`: #1a1a1a): One step lighter inside dark cards.

### Atmospheric Backdrop
- **Sky Light** (`{colors.gradient-sky-light}`: #cfe7ff) + **Sky Mid** (`{colors.gradient-sky-mid}`: #a8c8e8): The soft sky-blue gradient wash behind the homepage hero only. Not a brand action color.

### Hairlines
- **Hairline** (`{colors.hairline}`: #f0f0f3): Default 1px divider.
- **Hairline Soft** (`{colors.hairline-soft}`: #f5f5f7): Lighter divider.
- **Hairline Strong** (`{colors.hairline-strong}`: #dcdee0): Stronger panel outline.

### Text
- **Ink** (`{colors.ink}`: #171717): Display, body emphasis.
- **Body** (`{colors.body}`: #60646c): Default running-text: slightly cool gray.
- **Body Strong** (`{colors.body-strong}`: #171717): Same as ink.
- **Muted** (`{colors.muted}`: #999999): Sub-titles.
- **Muted Soft** (`{colors.muted-soft}`: #cccccc): Disabled text.
- **On Primary** (`{colors.on-primary}`: #ffffff): White text on black CTA.
- **On Dark** (`{colors.on-dark}`: #ffffff): White text on dark cards.
- **On Dark Soft** (`{colors.on-dark-soft}`: #b0b4ba): Muted off-white on dark.

### Semantic
- **Warning** (`{colors.accent-warning}`: #ab6400): Warning text inside docs callouts.
- **Preview** (`{colors.accent-preview}`: #8145b5): "Preview" tag color.
- **Success** (`{colors.semantic-success}`: #16a34a): Confirmation.
- **Error** (`{colors.semantic-error}`: #eb8e90): Validation errors.

## Typography

### Font Family
**Inter** is the single sans family across every text role. **JetBrains Mono** carries every code surface. Fallback: `-apple-system, system-ui, sans-serif`.

### Hierarchy

| Token | Size | Weight | Line Height | Letter Spacing | Use |
|---|---|---|---|---|---|
| `{typography.display-mega}` | 64px | 600 | 1.05 | -1.92px | Homepage hero h1 |
| `{typography.display-xl}` | 48px | 600 | 1.1 | -1.44px | Subsidiary heroes |
| `{typography.display-lg}` | 36px | 600 | 1.15 | -1.08px | Section heads |
| `{typography.display-md}` | 28px | 600 | 1.2 | -0.84px | Sub-section heads |
| `{typography.display-sm}` | 22px | 600 | 1.25 | -0.5px | Card group titles |
| `{typography.title-md}` | 18px | 600 | 1.4 | 0 | Component titles |
| `{typography.title-sm}` | 16px | 600 | 1.4 | 0 | List labels |
| `{typography.body-md}` | 16px | 400 | 1.5 | 0 | Default body |
| `{typography.body-sm}` | 14px | 400 | 1.5 | 0 | Footer body |
| `{typography.caption}` | 13px | 400 | 1.4 | 0 | Photo captions |
| `{typography.caption-uppercase}` | 11px | 600 | 1.4 | 0.88px | Section labels, badges |
| `{typography.code}` | 13px | 400 | 1.5 | 0 | Code blocks, JetBrains Mono |
| `{typography.button}` | 14px | 500 | 1.0 | 0 | CTA labels |
| `{typography.nav-link}` | 14px | 500 | 1.4 | 0 | Top-nav menu |

### Principles
- **Display weight stays at 600**: confident but not bombastic. Inter at 600 reads cleaner than 700.
- **Negative letter-spacing on display**: -0.5px to -1.92px tracking.
- **JetBrains Mono on every code surface.**

### Note on Font Substitutes
Inter and JetBrains Mono are both freely available, the system uses them directly.

## Layout

### Spacing System
- **Base unit:** 4px.
- **Tokens:** `{spacing.xxs}` 4px · `{spacing.xs}` 8px · `{spacing.sm}` 12px · `{spacing.base}` 16px · `{spacing.md}` 20px · `{spacing.lg}` 24px · `{spacing.xl}` 32px · `{spacing.xxl}` 48px · `{spacing.section}` 96px.
- **Section padding:** 96px.

### Grid & Container
- Max content width: ~1200px.
- Editorial body: 12-column grid.
- Feature card grids: 2-up at desktop for hero splits, 3-up for benefit grids.
- Ecosystem tile grid: 8-up at desktop.
- Footer: 5-column at desktop.

### Whitespace Philosophy
Generous editorial pacing. The white canvas does not compete with the hero's gradient sky wash; cards inside dense workflow sections sit close (16-24px gap).

## Elevation & Depth

| Level | Treatment | Use |
|---|---|---|
| Flat (canvas) | `{colors.canvas}` (#ffffff) | Body bands, footer |
| Card | `{colors.surface-card}` (#ffffff) | Content cards |
| Hairline border | 1px `{colors.hairline}` | Card outlines |
| Soft drop | `0 4px 12px rgba(0, 0, 0, 0.04)` | Hovered cards (single shadow tier) |
| Atmospheric gradient | Sky-blue radial wash | Hero backdrop only |
| Dark inversion | `{colors.surface-dark}` (#171717) | Dark feature cards, code blocks, featured pricing |

### Decorative Depth
- **Sky-blue gradient backdrop** in the hero only, atmospheric depth without claiming to be a brand color.
- **Device mockup composite** as page chrome: MacBook + iPhone showing real Expo dev surfaces.

## Shapes

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `{rounded.none}` | 0px | Reserved |
| `{rounded.xs}` | 4px | Inline tags |
| `{rounded.sm}` | 6px | Compact rows |
| `{rounded.md}` | 8px | CTA buttons, form inputs, ecosystem tiles |
| `{rounded.lg}` | 12px | Feature cards, code blocks, pricing tiers |
| `{rounded.xl}` | 16px | Device mockup cards |
| `{rounded.xxl}` | 24px | Larger atmospheric cards (rare) |
| `{rounded.pill}` | 9999px | Badges only |
| `{rounded.full}` | 9999px | Avatar plates (rare) |

Compact developer-ergonomic radii: 8px CTAs, 12px cards. Pill geometry is reserved for badges, never CTAs.

## Components

### Top Navigation

**`top-nav`**: Background `{colors.canvas}`, text `{colors.ink}`, height 64px. Layout: Expo wordmark left, primary horizontal menu (Tools / Workflows / EAS / Pricing / Docs / Showcase), Sign In + Get started CTA right.

### Buttons

**`button-primary`**: Pure black pill. Background `{colors.primary}`, text `{colors.on-primary}`, type `{typography.button}` (14px / 500), padding 10px × 18px, height 40px, rounded `{rounded.md}` (8px).

**`button-primary-active`**: Press state. Background `{colors.primary-active}`.

**`button-secondary`**: White card with 1px hairline-strong border. Background `{colors.surface-card}`, text `{colors.ink}`, 1px `{colors.hairline-strong}` border.

**`button-tertiary-text`**: Inline blue text link. Background transparent, text `{colors.text-link}`.

### Hero & Device Mockup

**`hero-band`**: Background `{colors.canvas}` with a soft sky-blue gradient wash behind the centered headline. Display headline in `{typography.display-mega}` (64px / 600 / -1.92px), subhead in `{typography.body-md}`, single primary CTA, then below, the device mockup composite.

**`device-mockup-card`**: A layered MacBook + iPhone composite showing real Expo dev surfaces. Background `{colors.surface-card}`, rounded `{rounded.xl}`. The MacBook holds the EAS dashboard or Expo Studio screenshot; the iPhone overlay shows the running app in Expo Go. This is the page chrome.

### Cards

**`feature-card`**: Background `{colors.surface-card}`, text `{colors.ink}`, type `{typography.title-md}`, rounded `{rounded.lg}`, padding 24px, 1px `{colors.hairline-strong}` border.

**`feature-card-dark`**: Dark variant. Background `{colors.surface-dark}`, text `{colors.on-dark}`. Same shape, dark inversion.

**`workflow-step-card`**: Step in the "Get your app on every device" workflow row. Background `{colors.surface-card}`, text `{colors.body}`, rounded `{rounded.lg}`, padding 20px. Layout: 32px square `{component.workflow-step-icon}` + step number + label + body.

**`workflow-step-icon`**: Square plate. Background `{colors.surface-strong}`, rounded `{rounded.md}`, 32px size.

**`testimonial-card`**: Quote card. Background `{colors.surface-card}`, text `{colors.body}`, rounded `{rounded.lg}`, padding 24px.

### Code & IDE

**`code-block`**: Inline code block. Background `{colors.surface-dark}`, text `{colors.on-dark}` in `{typography.code}` (JetBrains Mono 13px), rounded `{rounded.lg}`, padding 20px. White text on dark.

**`ide-mockup-card`**: Stylized IDE mockup. Background `{colors.surface-dark}`, rounded `{rounded.lg}`. Multi-pane editor + terminal preview.

### Pricing

**`pricing-tier-card`**: Standard pricing tier. Background `{colors.surface-card}`, rounded `{rounded.lg}`, padding 32px, 1px `{colors.hairline-strong}` border.

**`pricing-tier-featured`**: Featured tier. Background `{colors.surface-dark}`, text `{colors.on-dark}`. Same shape, dark inversion.

### Ecosystem

**`ecosystem-tile`**: Square logo plate for ecosystem partner logos (TypeScript, React, Sentry, etc.). Background `{colors.surface-card}`, rounded `{rounded.md}`, 64px size, 1px `{colors.hairline}` border.

### Forms & Tags

**`text-input`**: Background `{colors.surface-card}`, text `{colors.ink}`, rounded `{rounded.md}` (8px), padding 12px × 16px, height 44px, 1px `{colors.hairline-strong}` border. Focus thickens border to 2px ink.

**`badge-pill`**: Small uppercase pill. Background `{colors.surface-strong}`, text `{colors.ink}`, type `{typography.caption-uppercase}`, rounded `{rounded.pill}`, padding 4px × 10px.

### CTA / Footer

**`cta-band`**: Pre-footer band. Background `{colors.canvas}`, centered display headline in `{typography.display-lg}`, single black pill CTA. 96px padding.

**`footer-light`**: Closing white footer. Background `{colors.canvas}`, text `{colors.body}`. 5-column link list. 64×48px padding.

**`footer-link`**: Background transparent, text `{colors.body}`, type `{typography.body-sm}`.

## Do's and Don'ts

### Do
- Reserve `{colors.primary}` (black) for primary CTAs.
- Use `{colors.text-link}` (blue) for inline body links only, never on CTAs or buttons.
- Set every CTA at `{rounded.md}` (8px): developer dialect.
- Use Inter at weight 600 for display, 400 for body.
- Render every code surface in JetBrains Mono.
- Pair the hero with the device-mockup composite, it's the page chrome.

### Don't
- Don't introduce a saturated brand action color. Black is the only CTA fill.
- Don't use blue (`{colors.text-link}`) on a CTA. Inline links only.
- Don't drop display below weight 600 or above 700.
- Don't use full pills on CTAs: pills are for badges only.
- Don't replicate the sky-blue gradient backdrop outside the hero.
- Don't extract a CTA color from a third-party widget (cookie consent, OneTrust). The brand's CTA is what appears on actual page CTAs.

## Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|---|---|---|
| Mobile | < 640px | Hero h1 64→32px; device mockup → single iPhone screen; feature grid 1-up; nav hamburger. |
| Tablet | 640–1024px | Hero h1 48px; device mockup compresses; feature grid 2-up. |
| Desktop | 1024–1280px | Full hero h1 64px; full MacBook + iPhone composite; feature grid 3-up. |
| Wide | > 1280px | Content caps at 1200px. |

### Touch Targets
- Primary CTA at 40px height: at WCAG AA, padded for AAA.
- Search input 44px: at AAA.

### Collapsing Strategy
- Top nav switches to hamburger below 768px.
- Device mockup MacBook + iPhone collapses to a single iPhone preview on mobile.
- Feature grid: 3-up → 2-up → 1-up.
- Ecosystem tile grid: 8-up → 4-up → 3-up → 2-up.

## Iteration Guide

1. Focus on a single component at a time.
2. CTAs default to `{rounded.md}` (8px). Cards use `{rounded.lg}` (12px).
3. Variants live as separate entries.
4. Use `{token.refs}` everywhere: never inline hex.
5. Hover state never documented.
6. Inter 600 for display, Inter 400 for body. JetBrains Mono on code.
7. Black stays the only CTA color; text-link blue stays inline-only.

## Known Gaps

- Inter and JetBrains Mono are freely available, no licensing concerns.
- Animation timings (device mockup parallax, hero entrance) out of scope.
- In-app surfaces (EAS dashboard interactive, Expo Go simulator) only partially captured via marketing mockups.
- Form validation states beyond focus not visible on captured surfaces.

---

## Scope of this file on the platform (added during the build)

This design system styles **the platform itself**: the marketing site, sign-up and sign-in,
the editor dashboard, the platform admin, and the client portal (review links, invoices,
downloads). Its tokens live in `frontend/app/globals.css` (`@theme`), and the device-mockup hero
is `frontend/components/device-mockup.tsx`, showing the real review desk and client phone view.

It deliberately does **not** style editors' portfolio sites. Those are governed by the
template design bar below, because a portfolio built from Inter, a centred gradient hero and
rounded cards would defeat the point of having a portfolio. See `docs/DECISIONS.md` D-02.

## Template design bar (editor portfolio templates)

Priyanshu's bar, verbatim, is in `CLAUDE.md` so every session starts from it. In short:
no default AI/SaaS patterns (centred gradient hero, three-icon grids, logo rows,
Inter + indigo, shadcn/Tailwind-UI cards); motion, typography and layout are the product;
hand-rolled motion tied to scroll or interaction; a bespoke hero (canvas, WebGL or custom
SVG); asymmetric editorial layouts; a small deliberate palette per template; every template
its own design system.

How the launch templates meet it:

| Template | Hero (bespoke) | Type | Palettes (curated) | Motion signature |
|---|---|---|---|---|
| **Timecode** | Canvas-drawn edit timeline built from the editor's own project names; scroll scrubs it, the pointer nudges the playhead, the clip under it is "on V1". | Instrument Serif or Anton display against JetBrains Mono timecode; Newsreader body. | Ember, Phosphor, Tungsten (dark, one accent each). | Letterbox that opens with scroll on the featured cut; work list as clips with a spring-follow still under the cursor; bio "ink" rises with scroll; sections stamped with running timecode. |
| **Contact Sheet** | A tilted strip of film whose frames are the editor's stills; it advances frame by frame with the scroll (quantised, then eased) and a grease-pencil loop redraws around the selected frame. | Fraunces (soft, wonky optical sizes) or Syne; Newsreader body; mono edge-codes. | Paper, Cyanotype, Silver (warm/cool paper with one pencil colour). | Loupe that magnifies the still under the pointer; red rings on picks; index-card services that settle with scroll; taped testimonial notes; paper grain. |
| **Broadcast** | Split-flap board that flips through glyphs to spell the name, over SMPTE colour bars that shear with the scroll; live IST clock; ticker whose speed follows scroll velocity. | Bricolage Grotesque (condensed width axis) or Space Mono. | Signal, Night, Acid. | Rundown table with a live "PGM" monitor; formats that slide against each other; lower-third testimonials that wipe in; countdown process. |

Rules for all templates: no animation libraries (see `frontend/templates/motion-utils.ts`), honour
`prefers-reduced-motion`, pause animation loops off-screen, and review every template at
`/demo/<key>` with `scripts/shots.mjs` before shipping.

# QoreGauntlet — Design Source of Truth

**Version 2.0** (amended 1 Dec 2026: dark theme added under the user's
universal design rule — every build uses the skills library in
`~/workspace/design/skills/`). This document replaces v1 ("range logbook")
in its entirety. The v1 dark logbook — near-black bench, brass accent, top
bar, grade-as-rubber-stamp — is retired: not refined, not reskinned. If a
screen could be mistaken for the v1 site with a palette swap, it fails
review. If a screen disagrees with this file, the screen is wrong.

Method: design-taste-frontend (one system, plain copy in its own voice,
the product's own UI as the hero, no template look), impeccable (redesign
replaces the world; ambition as precision on Operate/Read surfaces),
make-interfaces-feel-better (states for every interaction, tabular
numbers, concentric radii, scale-on-press, interruptible transitions),
web-design-guidelines (visible labels, focus rings, 44px targets),
shadcn theming conventions (token-driven colour, radius scale).

**Order of decisions in this document is the order of work: composition
first, typography second, colour last.**

---

## 1. Direction — The Evidence Journal

QoreGauntlet's output is a *finding*: a measured claim about a contract,
backed by transactions anyone can re-check. The interface is designed as
the journal that publishes those findings — a scientific evidence journal,
in the tradition of the printed lab report and the data graphics of the
Swiss school: rigorous grids, hairline rules, numbered figures,
footnotes, and data given more ink than decoration.

Three consequences:

- **The data is the hero.** Every screen leads with a measurement, not a
  slogan. The home page's first screen is a masthead plus the verdict
  board (real grades, real value moved). The report page's first screen
  is the verdict and its strip (§5). There is no hero image, no
  illustration, no gradient: the evidence is the visual.
- **One signature visual: the Strip.** Every campaign renders as a
  horizontal measurement strip (§5): a track whose full length is the
  value at risk, a filled segment for the value the attacker actually
  moved, and twelve ticks — one per catalogue attack — coloured by
  outcome. Pure geometry (SVG/divs), drawn from the report's own
  numbers, at three sizes: full on the report, medium on target and
  leaderboard rows, small in tables. A reader who learns the strip once
  can read every screen.
- **Verdict colour is annotation ink.** Red and green exist only as a
  reviewer's annotations: a tick, a grade letter, a filled strip
  segment, a status mark. They never fill panels. Everything else is
  ink on the ground.

What this is *not*: not a dashboard of cards, no purple or blue "web3"
glow, no glass, no gradient hero, no emoji, no stock imagery, no
Inter-everything default.

## 2. Composition & layout

- **Left index rail** (desktop ≥1024px): 17rem, raised surface, right
  hairline. Top: the wordmark ("Qore" in display italic + "GAUNTLET" in
  sans caps) and a one-line description of the product. Middle: the
  index — Dashboard, Leaderboard, Fix Kit, Methodology, and the action
  "Register a target" set as a ruled button. Bottom: the live chain
  readout (diana block height, mono, tabular) and the theme toggle —
  the journal's colophon, updated from `/api/chain`. The active index
  entry is marked by a 3px ink bar at its left edge and ink (not
  secondary) text. The rail is sticky and full-height.
- **Mobile (<1024px):** the rail becomes a top masthead bar: wordmark
  left, chain height and theme toggle right; below it a horizontally
  scrollable index row with the same entries and the same active bar
  (rotated to an underline). No hamburger menu — every destination is
  one tap away and visible.
- **Content column:** max 68rem, padding 2.5rem 3rem (1.25rem on
  mobile), equal edges. Prose measures 65–72ch.
- **Composition grammar:** sections are separated by hairline rules and
  generous air (3rem), not by boxes. Tables sit directly on the ground.
  Panels exist only where a unit is genuinely standalone (a finding, the
  manifest, the drill warning) and use the raised surface + 1px line +
  radius 10px (inner elements 6px — concentric: outer = inner +
  padding step). No nested panels.
- **Footer:** inside the content column, a strong rule, then the
  standing honesty lines (testnet/local labelling, no mainnet code
  path) in footnote size.

## 3. Typography

Three families via `next/font/google`:

- **Display:** "Fraunces" (variable, optical sizing) — a serif with the
  character of journal lettering. Headlines, the wordmark, grade
  letters, verdict figures. Tracking −0.015em, headings
  `text-wrap: balance`.
- **Text / UI:** "Archivo" — a grotesque with engineered proportions.
  Body, navigation, labels, table text, buttons. Body 16px/1.6,
  `text-wrap: pretty`.
- **Data:** "Spline Sans Mono" — hashes, addresses, wei/ETH amounts,
  attack IDs, signatures, timestamps, block heights. If a value
  identifies or measures something, it is mono. `tabular-nums`
  everywhere a number can change.

Scale (rem): 0.75 caption · 0.8125 small · 0.9375 body-small · 1 body ·
1.1875 lede · 1.375 h3 · 1.75 h2 · 2.75 h1 · 4.25 masthead · 7 grade.

Labels: 0.75rem Archivo, uppercase, letter-spacing 0.14em, secondary
ink, always attached to the block they name (a table's caption row, a
figure's caption) — never a floating eyebrow above a headline. Headings
carry their own weight.

## 4. Colour — two designed token sets

Colour is decided last and implemented only as tokens (shadcn naming).
There are **two complete themes, each designed on its own terms**. The
dark theme is *not* the light palette darkened: it is the journal's
night room — a cool ink dark with its own surface steps and brightened
annotation inks, designed against its own contrast targets.

### 4.1 Light — paper

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#F6F3EC` | Page ground — warm journal paper |
| `--paper-raised` | `#FDFBF7` | Raised surfaces: tables on hover, form fields, the rail |
| `--plate` | `#171410` | The one dark material: code plates and the verdict band's grade block — a figure plate, never a page theme |
| `--plate-ink` | `#F6F3EC` | Text on the plate (constant across themes) |
| `--ink` | `#1C1913` | Primary text — warm near-black |
| `--ink-2` | `#5A5344` | Secondary text (tinted from the ink hue, never grey) |
| `--ink-3` | `#8B8271` | Tertiary text, footnote metadata |
| `--line` | `#DCD4C2` | Hairlines, table rules, borders |
| `--line-strong` | `#B9AF97` | Structural rules: masthead rule, rail edge, table head rule |
| `--breach` | `#BC2A1A` | Attack SUCCEEDED, Critical, grades D/F. Annotation ink only |
| `--held` | `#14684A` | Attack REFUSED, controls passed, grades A/B. Annotation ink only |
| `--caution` | `#96690A` | High severity, warnings |
| `--grade-c` | `#7D6414` | Grade C only |
| `--focus` | `#BC2A1A` | Focus rings (2px, offset 2px) — the reviewer's pen |

Contrast on paper: ink ≈ 14.6:1 · ink-2 ≈ 6.9:1 · breach ≈ 5.6:1 ·
held ≈ 6.1:1 · caution ≈ 5.2:1. All text ≥ 4.5:1.

### 4.2 Dark — the night room

A cool, blue-neutral ink dark (no sepia, no warm wash — the failure
mode this set is designed against). Surfaces step in clearly separated
increments so structure reads without relying on shadows.

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#0E0F11` | Page ground — cool ink dark |
| `--paper-raised` | `#17181C` | Raised surfaces — a full step above the ground |
| `--plate` | `#050607` | Figure plates — a full step below the ground, edged with `--line-strong` |
| `--plate-ink` | `#F6F3EC` | Text on the plate |
| `--ink` | `#F2EFE6` | Primary text |
| `--ink-2` | `#B9B3A5` | Secondary text |
| `--ink-3` | `#8E887B` | Tertiary text, footnote metadata |
| `--line` | `#26282D` | Hairlines, table rules |
| `--line-strong` | `#3E4046` | Structural rules |
| `--breach` | `#E5604D` | Brightened annotation ink for dark grounds |
| `--held` | `#3FA97C` | Brightened annotation ink for dark grounds |
| `--caution` | `#D9A83C` | Brightened annotation ink for dark grounds |
| `--grade-c` | `#C9A83C` | Grade C |
| `--focus` | `#E5604D` | Focus rings |

Contrast on the dark ground: **primary text ≈ 15:1 (target ≥ 7:1,
met)** · ink-2 ≈ 8.6:1 · breach ≈ 5.9:1 · held ≈ 6.4:1 · caution
≈ 8:1. Grades keep exactly one colour each per theme, consistent on
every surface: A/B held, C grade-c, D/F breach. Grade letters are set
in the display serif at large size — a printed verdict, not a badge.

Theme selection: a toggle in the rail (Sun/Moon, Lucide), persisted in
`localStorage` (`qg-theme`), applied before first paint by an inline
script; first visit follows `prefers-color-scheme`. Browser surfaces
are themed in both modes: selection is breach at 18%, caret breach,
scrollbar thin with a line-strong thumb.

## 5. The Strip (signature visual)

Drawn from a run's report, geometry only:

- Track: full width = value at risk (wei). Height 10px (full size),
  line ground; on a breached run the track carries a breach wash
  (7% light / 12% dark).
- Moved segment: from the left, width = valueMoved / valueAtRisk,
  filled breach (or held at width 0 — rendered as a 3px held cap at
  the origin so "nothing moved" is a visible mark, not an absence).
- Ticks: 12 vertical ticks, one per attack A1–A12 in catalogue order,
  evenly spaced, coloured by outcome: SUCCEEDED breach, REFUSED held,
  NOT_APPLICABLE line-strong (white 40% on the plate), ERROR caution.
  On the report page each tick links to the attack's log row with an
  accessible label.
- Caption (below, mono small): "0.8 of 1.2 ETH moved · 5 of 12 attacks
  succeeded" — computed from the same numbers, never hand-written.
- The full-size strip animates once on load: the moved segment scales
  from 0 to its width over 600ms ease-out (transform-origin left),
  honouring `prefers-reduced-motion`. No other entrance motion exists.

## 6. Pages

- **Dashboard (`/`).** Masthead: Fraunces headline stating the product's
  act ("Twelve attacks. One stolen key. Every hole, evidenced."), a
  standfirst paragraph, then the **verdict board** — a table of every
  attested target with grade letter (serif, grade colour), name, strip
  (small), value moved of at risk, environment, date. Below: the two
  reference targets as opposing plates (VulnerableVault / HardenedVault)
  in a two-column spread with their latest strips and grades — the
  product's argument in one view. Then recent campaigns as a ledger
  table, then the "why the application layer" essay in two columns with
  a pull-figure (the window diagram: three lanes — Native / EVM window /
  contract — drawn as an SVG figure with caption, themed by the same
  tokens).
- **Report (`/runs/:id`).** The centre of gravity. Order is fixed:
  verdict → controls → attack log → findings → surface map → manifest.
  Verdict: a plate band — giant Fraunces grade on `--plate`, beside it
  the full strip and the two instrument figures (at risk / moved, mono,
  exact wei as a sub-line). Controls as a checklist with held marks.
  Attack log: table; each tx hash has a copy button. Findings: journal
  notes with a severity margin mark (a coloured square + mono severity
  label), Evidence → Explanation → Fix in that order. Manifest:
  footnote block, full report hash, copy button.
- **Target (`/targets/:id`).** Header: name, kind, addresses as a ruled
  data list; grade history as a row of serif grade letters joined by
  arrows (the F → A story where it exists); latest strip; surface map;
  campaign history ledger; the Run campaign action (§7).
- **Leaderboard (`/leaderboard`).** Ranked table, rank numerals in
  Fraunces; each row carries the medium strip; the local/testnet
  distinction is a column, never a footnote afterthought.
- **Fix Kit (`/fix-kit`).** A Read page: article measure, code shown as
  dark plates (figure treatment, `--plate` ground, plate-ink text,
  mono) with figure captions naming the file. Per-attack remediation as
  an indexed list with anchor ids (report findings link here). All
  figures must be exact — ML-DSA-87 signature size is **4,627 bytes**
  (chain canonical); 4,595 appears only inside the finding's story,
  explicitly as the wrong textbook value the first adapter enforced.
- **Methodology (`/methodology`).** A Read page: threat model, the
  window figure, the catalogue as an indexed table (ID, name, severity,
  success test), scoring stated as a table of thresholds, limitations
  in the same type size as results.
- **Register (`/targets/new`).** The form as a journal submission form:
  ruled field rows, visible labels above fields, mono inputs for
  addresses/signatures, the reference targets as selectable plates, the
  drill warning as a caution-ruled block with its acknowledgement
  checkbox, errors under their fields in breach.

## 7. Components & states

- **Buttons.** Primary: ink ground, paper text, radius 8px; hover lifts
  1px and deepens shadow; active `scale(0.96)`; focus-visible 2px focus
  ring offset 2px; disabled tertiary ink, no pointer. The attack action
  ("Run campaign") is the one red button: breach ground — starting an
  attack is the product's deliberate act. Loading replaces the label
  with a mono status ("QUEUING…"), never a spinner. Hit areas ≥ 44px.
- **Status marks.** Outcome is icon + text, never colour alone: Lucide
  `ShieldX` (succeeded/breach), `ShieldCheck` (refused/held), `Minus`
  (not applicable), `TriangleAlert` (error/caution), `Check` (control
  passed). One stroke weight (1.75) throughout; states via `currentColor`.
- **Tables.** Caption row (label + count), head rule line-strong, row
  rules line, row hover raised surface, numeric columns right-aligned
  mono tabular. First column is the identifier.
- **Copy buttons** on hashes: Lucide `Copy` → `Check` cross-fade
  (opacity/scale/blur), with an `aria-label` naming the full value.
- **Theme toggle.** Lucide `Sun`/`Moon` cross-fade, 44px hit area,
  `aria-label` naming the mode it switches to.
- **Empty states.** A ruled block with one plain sentence and the
  action that fills it. No illustrations.
- **Errors.** API failures render as a caution-ruled block carrying the
  API's own message verbatim. Nothing auto-dismisses.

## 8. Motion

One authored moment (the strip, §5) plus micro-interactions: link
underlines draw from the left (160ms), buttons lift/press, index
entries slide their active bar (180ms ease-out, interruptible
transitions only — never `transition: all`). Nothing fades in on
scroll; nothing parallaxes. `prefers-reduced-motion` stills
everything, content fully visible.

## 9. Voice

Plain, measured, British English. The journal reports measurements:
"The attacker moved 8 of 12 ETH" — never hype. Limitations are stated
in the same size as results. Banned: "revolutionary", "seamless",
"cutting-edge", exclamation marks in headings.

## 10. Machinery (unchanged by this redesign)

Presentation only. The API client (`src/lib/api.ts`, `QG_API_URL`), the
`/api/chain` route, the seeded campaign data, the polling behaviour and
every figure's provenance are exactly as before. No mock data, no
invented numbers: if the API does not provide it, the page does not
print it. Local runs are labelled LOCAL ANVIL wherever their numbers
appear; a local result is never dressed as a testnet result.

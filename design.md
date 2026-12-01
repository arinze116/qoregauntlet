# QoreGauntlet — Design Source of Truth

This document governs every screen of the QoreGauntlet web platform and the
API's data presentation choices. It is written before the code (design-first
workflow) and the code is built to it. If a screen disagrees with this file,
the screen is wrong.

Informed by the design skills in `~/workspace/design/skills/` — principally
design-taste-frontend (one system, plain copy in its own voice, no generic
template look), make-interfaces-feel-better (states for every interaction,
nothing dead on hover) and impeccable (paper-and-instruments discipline:
restrained colour, colour only where it must *read*).

---

## 1. Direction

**A range logbook, not a dashboard.** QoreGauntlet is an instrument that fires
attacks at contracts and records what happened. The interface should feel like
the logbook of a well-run test range crossed with a forensic lab notebook:
numbered attacks, measured values, hashes as evidence, verdicts stamped at the
end. Nothing decorative that is not also information.

Three consequences:

- **Evidence before verdict.** The report page (§5) always shows the proof
  (transaction hashes, balances moved) before the explanation, and the
  explanation before the fix. That order is the product's credibility and it is
  never inverted for visual effect.
- **Numbers are set like instruments.** Every measured value (wei, ETH, grade,
  block height) is tabular monospace, right-aligned in tables, and never
  rounded silently — wei values carry their exact integer in a tooltip /
  secondary line.
- **Colour is a verdict, not a theme.** Red appears only where an attack
  succeeded or a finding is Critical. Green only where an attack was refused
  or a control passed. Everything else is ink, paper and one brass accent.
  A page that is "colourful" is a page that is lying about severity.

What this is *not*: no gradient hero, no glassmorphism, no purple/blue
"web3" glow, no card-grid of identical feature tiles, no emoji icons, no
stock illustration. If a screen could be reskinned into a generic SaaS
landing page by swapping the logo, it fails review.

## 2. Palette

Dark is the only theme. A test range runs at night; the logbook is printed
in light ink on a dark bench so hashes and figures stay legible for hours.

| Token | Value | Role |
| --- | --- | --- |
| `--bench` | `#0d0f0e` | Page background — near-black with a green cast, like anodised metal |
| `--panel` | `#141716` | Raised surfaces: report sections, tables, forms |
| `--panel-2` | `#1a1e1c` | Hover / nested surface |
| `--ink` | `#e8e6df` | Primary text — warm paper white |
| `--ink-dim` | `#9aa39d` | Secondary text, labels, evidence metadata |
| `--ink-faint` | `#5f6a63` | Tertiary text, disabled, footnotes |
| `--rule` | `#262b28` | Hairlines, table rules, borders |
| `--brass` | `#c8a24a` | The single accent: links, the wordmark rule, active nav, focus rings. Used sparingly, never as a fill for large areas |
| `--breach` | `#e5484d` | Attack SUCCEEDED, Critical findings, grade D/F. Nothing else |
| `--breach-dim` | `#5a2326` | Breach surface tint (row wash) |
| `--held` | `#3fb68b` | Attack REFUSED, controls passed, grade A/B. Nothing else |
| `--held-dim` | `#1d3a30` | Held surface tint |
| `--caution` | `#d9a13b` | High findings, CONTAMINATED / NOT_APPLICABLE states, warnings |
| `--grade-c` | `#b7a642` | Grade C only |

Grades have exactly one colour each and it is consistent everywhere
(leaderboard, report stamp, target history): A/B `--held`, C `--grade-c`,
D/F `--breach`. Grade letters are always set in the display face at large
size — the grade is a stamp, not a badge pill.

## 3. Typography

Two families, loaded via `next/font/google` with system fallbacks:

- **Display / headings:** "Space Grotesk", fallback `system-ui`. Tight
  tracking (-0.02em), sentence case. Headings state facts ("Campaign report"),
  never slogans with exclamation or emoji.
- **Body:** "Space Grotesk" at 15–16px for prose keeps one voice; long
  explanatory text (methodology, fix guides) uses the same face at 16/1.65.
- **Data / mono:** "IBM Plex Mono", fallback `ui-monospace, SFMono-Regular,
  Menlo`. Mandatory for: hashes, addresses, wei/ETH amounts, attack IDs,
  function signatures, status codes, timestamps, block heights. If a value
  identifies or measures something, it is mono. No exceptions.

Scale (rem): 0.75 labels · 0.8125 small · 0.9375 body-small · 1 body ·
1.25 h3 · 1.6 h2 · 2.4 h1 · 4.5 grade stamp.

Labels and kickers: 0.75rem mono, uppercase, letter-spacing 0.12em,
`--ink-dim`. This is the logbook's running head and appears above every
section ("ATTACK LOG — VULNERABLEVAULT", "EVIDENCE", "FIX").

## 4. Layout

- Max content width 72rem, equal left/right edges, 1.5rem gutters (1rem
  under 640px).
- Header: a single hairline-underlined bar — wordmark left ("QOREGAUNTLET"
  in display caps with a brass rule under "QORE"), nav right (Targets,
  Leaderboard, Fix Kit, Methodology). No header buttons except "New target".
- Vertical rhythm in whole screens: hero is short (this is a tool, not a
  marketing page) — headline, one plain sentence of what the product does,
  the two reference targets. Content follows immediately.
- Tables over cards for anything comparative (runs, leaderboard, surface
  map, attack log). Cards are reserved for the two reference targets and
  individual findings, where each unit is genuinely standalone.
- The report page is a single column, max 56rem for prose sections, with
  tables allowed to break to the full 72rem. A reader scans it top to
  bottom like a document: verdict → numbers → attack log → findings →
  surface map → manifest.

## 5. The report (centre of gravity)

`/runs/:id` is the product. Its anatomy, in fixed order:

1. **Verdict band.** Grade stamp (huge letter, grade colour), target name,
   environment label. A LOCAL run is labelled `LOCAL ANVIL — NOT A TESTNET
   RESULT` in caution colour wherever its numbers appear; a diana run
   carries chain ID and start block. Two instrument figures beside the
   stamp: **Value at risk** and **Value moved by the attacker**, mono,
   ETH with exact wei beneath.
2. **Controls.** What was proven to work legitimately (e.g. the owner's real
   PQ-signed withdrawal) — held-green rows. A report without controls is
   not credible, so they sit above the attacks.
3. **Attack log.** One table row per catalogue attack A1–A12: ID (mono),
   name, target function (mono), status chip, value moved, tx hash
   (truncated middle, mono, copy-on-click). Succeeded rows get the
   breach-dim wash. NOT_APPLICABLE rows are dimmed and their reason is
   visible without expanding — a hidden limitation is a lie.
4. **Findings.** One card per finding, ordered by severity. Inside, the
   fixed order from §1: **Evidence** (hashes, scanner rules fired) →
   **Explanation** (plain language, what this means for the contract) →
   **Fix** (the Fix Kit pattern name and a link to `/fix-kit#<attackId>`).
   Severity is a left border in the severity colour plus a mono label;
   Critical additionally tints the card.
5. **Surface map.** Table of every function: signature, classification
   chip, rules fired, planned attacks. Classifications use text labels,
   not colour alone.
6. **Manifest.** The reproducibility block: catalogue version, chain ID,
   start block, drill account, bounty, report hash (SHA-256, full, mono).
   Set small, dim, complete.

Live runs (status not terminal) show the same skeleton with attack rows
appearing as results land and a plain "running" indicator — no skeleton
shimmer, no spinner GIFs; a mono status line updates (`ATTACKING — A6 of
A12`). The page polls the API every 2s and stops at a terminal state.

## 6. Components and states

- **Buttons.** Primary: brass text on `--panel-2` with a brass hairline —
  never a solid brass block. Destructive/attack actions ("Run campaign")
  use breach-red text and border; starting an attack should feel deliberate.
  Every button: default, hover (border brightens, 1px lift), active
  (pressed, no lift), focus-visible (2px brass outline), disabled
  (faint, no pointer events). Loading state replaces the label with a mono
  status ("QUEUING…") — never a bare spinner.
- **Status chips.** Mono uppercase text with a 1px border in the status
  colour on a transparent ground: SUCCEEDED (breach), REFUSED (held),
  NOT_APPLICABLE (faint), ERROR / CONTAMINATED (caution), RUNNING (brass,
  pulsing dot via CSS only). Chips never use filled backgrounds.
- **Forms (`/targets/new`).** Labels above fields, mono inputs for
  addresses/ABIs, inline validation messages in breach-red beneath the
  field they belong to, and the drill-key warning as a bordered caution
  panel that must be acknowledged by checkbox before submit enables.
  The two reference targets are offered as pre-authorised choices at the
  top — the path a judge takes.
- **Tables.** Hairline row rules, no zebra striping, row hover
  `--panel-2`, numeric columns right-aligned mono, first column is the
  identifier (attack ID, target name, grade).
- **Empty states.** Plain mono sentence and the action that fills it
  ("No campaigns yet. Run one against a reference target →"). No
  illustrations.
- **Errors.** API failures render as a caution-bordered panel with the
  API's own message verbatim. Never a toast that auto-dismisses evidence.

## 7. Motion

Restrained, per make-interfaces-feel-better: 120–180ms ease-out on hover
lifts (cards +2px), link underlines draw from the left, the running-status
dot pulses. Nothing else moves. No entrance choreography, no parallax, no
scroll triggers — a logbook does not perform.

## 8. Voice

Plain, measured, British English. The product reports measurements; the
copy does the same. "The attacker moved 8 of 12 ETH" — never "🚀 Devastating
breach detected!". Limitations are stated in the same size as results.
Words like "revolutionary", "seamless" and "cutting-edge" are banned.

## 9. API presentation decisions (apps/api)

- **Persistence: a JSON document store** (`apps/api/data/store.json`),
  written atomically (temp file + rename) behind a small repository layer
  whose interface mirrors SPEC §7's entities. Justification: the API is a
  single-node local product at this stage; a JSON store has zero native
  dependencies (no SQLite compilation risk in this environment), is
  inspectable by hand — which matters for a product whose ethos is
  verifiable evidence — and the repository interface is the seam where a
  SQLite/Postgres adapter drops in later without touching routes or the
  worker. Concurrency is handled by serialising writes through one
  in-process queue; this is documented as a local-stage limitation, not
  hidden.
- The API never persists a drill key (SPEC §9.3): run creation accepts the
  sealed payload field and discards it after handing the job to the worker;
  for local reference-target campaigns the worker needs no user key at all
  (it uses the local Anvil accounts), and the store records only the drill
  *address*.
- Report hashes are SHA-256 over a canonical JSON serialisation (sorted
  keys) of the report, computed by the API when a run completes, so the web
  manifest block and any future registry record agree byte-for-byte.
- Local runs are labelled `LOCAL_ANVIL` in every API response field that
  carries environment, end to end. The API has no code path that can label
  a local run as a testnet run.

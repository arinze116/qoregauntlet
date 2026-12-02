# QoreGauntlet design v4.0 · A calm surface for hard evidence

## Direction

QoreGauntlet is a Q-Day attack simulator for QoreChain dApps. A judge or contract developer should understand the invariant, see measured Diana Testnet proof and find the on-chain evidence in the first visit. The evidence wins the attention, not the security chrome.

V3 already put the right facts on the right pages. Its split, green-tinted console made the navigation, claim and data compete in the same visual register. V4 replaces the split with an invitation and a reveal: centered category pill, readable invariant, concise explanation and action pair, then the real measured-results table, presented as the product rather than a screenshot of it. All subsequent pages keep v3's content order and use the same neutral primitives. The QoreGauntlet name, shield mark, terminology and implementation are ours; Dub supplies the visual language only.

## What the reference actually does

**Verified** in public Chromium renders on December 2, 2026: [Dub home](https://dub.co/), [Links](https://dub.co/links), [Analytics](https://dub.co/analytics), and the [Analytics help article](https://dub.co/help/article/dub-analytics) and its [Events UI image](https://assets.dub.co/cms/events-stream-dashboard-01.png). The home and Links pages use a centered opening, a small pill or product tag, bold dark/white action contrast and a lightly divided layout. Analytics takes the same tokens to an asymmetric opening. The Events image shows a rounded white frame, small interface labels, stable column alignment and fine rules. See [v4 reference notes](docs/design-references/reference-notes-v4.md) for measured values, Pinterest and Framer research, and reference limitations.

**Verified correction to the hypothesis:** public Dub sets Inter for UI and body (navigation/buttons 14px/500), but its marketing display headings use Satoshi (48px/500 observed desktop), not Inter. Dub's public hero has faint line-grid framing; some product regions use coloured gradients. **V4 decision:** use Inter everywhere, tighten display tracking, translate lines to the brief's single subtle dot grid, and omit the gradients. QoreGauntlet's dark set is designed here; it is not a claim about a verified Dub dark theme.

## System

| Token | Light | Dark |
|---|---|---|
| Canvas / surface / inset | `#fafafa` / `#ffffff` / `#f5f5f5` | `#101010` / `#171717` / `#202020` |
| Text / secondary / micro-label | `#171717` / `#525252` / `#636363` | `#fafafa` / `#c4c4c4` / `#a6a6a6` |
| Hairline / strong hairline / hero dot | `#e5e5e5` / `#a1a1a1` / `#dfdfdf` | `#303030` / `#666666` / `#2d2d2d` |
| Primary action / text | `#171717` / `#ffffff` | `#fafafa` / `#171717` |
| Held / breach / caution | `#166534` / `#a52332` / `#854d0e` | `#96dfab` / `#ffabb1` / `#f2cc85` |
| Held / breach / caution wash | `#eaf6ed` / `#fcecef` / `#faf0dd` | `#20372a` / `#3b2528` / `#382d1d` |

- **Type.** Variable Inter from `@fontsource-variable/inter`, locally bundled. Hero 30–52px (34px at 390px), 600, tight `-.055em`, line height ~1.06. Page title 32–44px/600; section title 20–24px/600. Body 14–16px; primary hero sub 15–16px. UI 13–14px/500–600; captions 12px; micro-labels 11–12px/600, restrained tracking. Use Inter tabular numbers for money, grades, counts and dates. Use system mono only for identifiers, hashes, technical literals and actual code. No serif.
- **Spacing and grid.** Scale: 4/8/12/16/20/24/32/40/48/64/80px. Shared shell caps at 1152px plus viewport gutters within that size; gutters 16px at phone, 32px at tablet and up. Dashboard hero and results are centered; the results card caps at 896px. 640px changes data density; 768px changes gutters; at 1024px header becomes one row and existing desktop content splits have room. Space is spent on the opening, not between individual evidence rows. At 390px, the four results and attestation caption must be above the fold without horizontal page scroll.
- **Surfaces.** 1px neutral hairlines; 8px buttons and inputs, 14px cards, fully rounded badges. Default light shadow `0 1px 2px #00000008`; proof shadow `0 12px 32px -12px #0000001a` over a lighter contact shadow. Dark uses lower-contrast surface separation and quiet black shadows. No tinted navigation, gradients, glass, coloured shadows, or dark slabs in light mode. Only a small neutral dot grid decorates the hero.
- **Components.** Rounded neutral current nav link, primary/secondary and icon actions, labelled scroll regions, hoverable native table rows, compact grade/status/environment pills, segmented local section navigation, bordered forms/code/evidence blocks, and readable disabled/empty/error/stale states. Environments are neutral identifiers, never implied verdicts. Use colour only for grade and success/held, caution or breach states, paired with words/icons. Testnet QOR and local ETH are still tagged wherever amounts appear; raw identifiers remain in copyable mono contexts.
- **Interaction and accessibility.** 44px action and primary navigation targets; a shared 2px neutral focus outline in each theme; target focus and no sticky layer covering evidence. Short colour transitions only (140ms), hover on fine pointers, reduced-motion handling and no entrance animation. Primary text ≥7:1 on all base surfaces; body and semantic badge text ≥4.5:1. Prefer native controls; no theme flash or dependency on colour for validation or states. Use Lucide strokes where a control or semantic icon aids scanning, not decoration.

## Routes

| Route | Composition in v4 |
|---|---|
| `/` | White top nav with mark and links at the left, actions right; centered pill, invariant and action pair over restrained dots. The raised results panel uses a caption header, its Diana pill, real compact comparison rows and an on-chain footnote. Existing Targets and surface map follow on quiet surfaces. |
| `/targets/[id]` | Simple target title and readable metadata, latest verdict tiles, and campaign history in white cards. An explicit neutral/caution Run explanation sits next to its trigger; never start a hosted run. |
| `/targets/new` | Narrow lead with a layered form and a small explanatory companion card. Choice rows are neutral except actual validation; bracket action and inline errors clearly. |
| `/runs/[id]` | Report title, compact result summary and in-page links, then attestation and report sections in their original order. Give registry identifiers and dual hashes framed rows, and keep semantic colours on results, grades and findings. Preserve scan basis, runtime outcomes and local-record label. |
| `/leaderboard` | Title, neutral ranking-rule note and a single framed table. Grey headers, hairline row divisions, quiet hover; phone keeps ranking, both value columns and row environment visible. |
| `/fix-kit` | Documentation-like column, neutral section links, copy tools in framed filenames, pale code in light mode and charcoal in dark. Actual bundled sources and finding-to-fix links remain. |
| `/methodology` | A documentation header and neutral section links lead into the same prose, attack catalogue and grade rules. Tables adopt the shared header/rule density. |

## Sequence and acceptance

1. Verify the sources and freeze this design before implementation. Compare the visual language, not Dub's content or exact pixels.
2. Land the shared tokens, navigation and dashboard; review the first screen at 1440, 768 and 390. Extend the primitives across the other routes without introducing a second component system.
3. Install at the workspace root, production-build the web app, typecheck root and app. Keep API plumbing, campaign controls, contract sources and build sync on their existing Next.js/TypeScript boundaries. Retain Tailwind and Lucide. Inter is the only new project dependency: a self-hosted sans avoids a remote build font fetch; no change to programming language, runtime or architecture.
4. Compare real browser imagery to the references, test both themes across the route set, then verify zero POSTs on hosted Run, advancing no-store chain polls, matching dual hashes, inline form errors and source fidelity against existing recorded data. No new campaign, synthetic results, main merge or deployment. QA evidence will live in `design-qa-v4.md` and `demo/redesign-v4-shots/`.

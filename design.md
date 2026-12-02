# QoreGauntlet design system · v3.0

## Direction: a contract security console

QoreGauntlet tests what a stolen classical key can actually do to a QoreChain dApp. A judge or developer should understand the test, read the result, and reach the evidence in one visit. Lead with the invariant: **A stolen classical key must move 0 funds against a PQ-hardened contract.** Put the measured Diana testnet verdicts beside it: VulnerableVault F, 0.8 QOR moved of 1.2 QOR at risk; HardenedVault, PQVault and VerdictRegistry A, 0 QOR moved. Render those figures from recorded campaigns, not from this document. This is measured campaign evidence, not a claim of universal safety.

V2 asked readers to decode a journal, a serif masthead, a measurement strip and tick marks. V3 names the product category immediately, uses a horizontal application header, compares named amounts directly, and puts the on-chain proof one click from each verdict. No paper textures, stamps, bars, ornamental graphs, or implied severity based on colour alone. The QoreGauntlet signature is a bracketed shield, deep evergreen action colour, and a report view organised around funds moved and what the chain recorded.

## Composition

- **Shell:** compact top navigation with active location, GitHub, theme, and Register target. On narrow screens put destinations on the second row and keep target registration in reach. Place chain polling inside the dashboard's environment strip, below the principal proof on mobile; pages do not start parallel polls. Footer states testnet/local scope and links to source. Active route and skip link are keyboard discoverable.
- **Dashboard `/`:** two-column opening: title, definition and two useful next steps on the left; an evidence panel on the right with a Diana label, an actual recorded comparison table (target, grade, moved, at risk), and report links. Put the vulnerable comparison first. Below, a compact environment/chain strip and registered-target table with latest grade, environment, and path to each detail page; then recent campaign activity. On mobile the two hero regions stack in reading order.
- **Target `/targets/[id]`:** back link, contract name/address and environment, followed by available actions. Surface scan and run history are separately labelled; the latest run summary leads with grade, moved and at risk. Read-only mode must show its explanation before any action, never create a run in this mode, and preserve existing supported modes.
- **Register `/targets/new`:** title and plain purpose, form on the left, compact scope/requirements to the right; stack form first on phone. Field labels and inline messages remain in flow, with submit disabled until valid. Keep the same-origin submit path.
- **Report `/runs/[id]`:** campaign title, environment and status; metric band with grade, funds moved and funds at risk. Put on-chain attestation close to the summary; registry address, registry run ID, and record/attest transaction links expose both hash forms with copy. Local reports explicitly say local record. Outcomes get a true table and findings keep runtime outcomes and scan basis. Keep guard controls, pending, failure, and missing-data states explicit.
- **Leaderboard `/leaderboard`:** rank, target, grade, moved, at risk, environment and report; plain ranking rule above the table. No score-derived graphic. Preserve source ordering.
- **Fix Kit `/fix-kit`:** lead with the intended defensive use. Show PQGuard, enrolled adapter and companion example in labelled, scroll-contained source panels with copy; preserve bundled Solidity and proof links. Treat code as code, not decoration.
- **Methodology `/methodology`:** lead with the invariant and scope; keep a scannable contents list, catalogue, outcome meanings, taxonomy, and calculation. Distinguish static findings, runtime tests, and verdict registration.
- **`/api/chain`:** no visual page; status sourced from the SDK using `fetchCache = "force-no-store"`. Surface last-read timestamp beside height, loading/failure, and stale on a failed refresh or age past two intervals. A successful read does not prove the chain produced a new block.

## Typography

Archivo for all interface copy and headings, Spline Sans Mono for addresses, identifiers, amounts, and code. Both are existing choices; use compact sans display rather than adding a third family. Dashboard headline 37–58 px / 1.05 with tight optical tracking; inside-page headings 34–48 px; section heads 22–25 px; standard text 15–16 px; secondary text 13–14 px; table headings and metadata 11–12 px. Mono numbers are tabular. Short uppercase labels only for environment and metadata. Limit prose to roughly 65 characters; allow identifiers to wrap or scroll in their own code region and give long values a copy affordance.

## Colour and surfaces

| Role | Light: mineral console | Dark: graphite console |
|---|---|---|
| Canvas / panel / inset | `#f4f7f6` / `#ffffff` / `#eef3f1` | `#101614` / `#171f1c` / `#202c27` |
| Primary / secondary / muted text | `#14231d` / `#3f544b` / `#52665d` | `#edf7f1` / `#b5c9be` / `#98aea2` |
| Border / emphasised border | `#d6e2db` / `#9eb2a7` | `#2d3d34` / `#52685d` |
| Action / action text | `#15503d` / `#ffffff` | `#a1ebc5` / `#102c21` |
| Held / breach / caution | `#146747` / `#a52d34` / `#795309` | `#8ce5b6` / `#ff9ba0` / `#f2ce81` |
| Held / breach / caution background | `#e5f4eb` / `#fbecee` / `#fff3d9` | `#1e382b` / `#40292d` / `#3a3020` |

Dark is a dedicated token set, with a luminous action instead of a reversed light background. Primary text must exceed 7:1 against canvas, panel, and inset in both themes; body and state text must meet 4.5:1. Use semantic red for attack success/breach, green for refused/held and verified evidence, amber for attention, and neutral for not applicable. No decorative gradient, glass, or colour-only state. One understated shadow is reserved for the dashboard proof; use borders elsewhere.

## Layout and components

- Fluid centred shell, maximum 1280 px, 20 px phone and 36 px wider gutters; 4/8/12/16/24/32/48/64 px rhythm. At ~1024 px use split proof and form layouts; around 768 px preserve full-width tabular relationships where they fit; at 390 px show key fields first and contain any code/table overflow in a labelled, focusable region. Touch targets aim for 44 px, including primary navigation. Radii: 4 px for small marks, 7 px for actions, 12 px for panels.
- Use one semantic heading hierarchy, native tables with header cells, definition lists for recorded metrics, and Lucide outline icons with words. A grade is a compact labelled mark, not a stamp. Link targets lead to reports rather than undocumented explorer states. All amounts retain their unit and an adjacent environment label; unknown data is not relabelled as Diana.
- Buttons have primary, outlined, and quiet styles. Show explicit hover, pressed, disabled, pending and copy confirmation states; errors sit beside the affected action. A visible solid focus ring must work on both palettes. Honour reduced motion; use short colour transitions only and no decorative entrance sequence. Avoid sticky regions that obscure keyboard focus; the default stacking order is document flow with the skip link above it.
- No data substitute for unavailable calls and no invented measurements. Empty tables get a specific next action, loading banners explain what is pending, and a missing record is not an empty successful report. Render server data with existing Next.js/TypeScript boundaries and use client JS only for local interactive state. Retain Tailwind, Lucide, shared API types, scoped CSS, contracts bundling, and same-origin proxies. No new app dependency.

## Sources and validation

- [Feedly Vulnerability Intel](https://feedly.com/new-features/posts/vulnerability-dashboard-real-time-cve-intelligence-tailored-to-your-stack-and-risk-criteria) informed named column headings and short state labels; skip analytics charts.
- [Audit Logs UI](https://dribbble.com/shots/23296636-Audit-Logs-UI) informed stable row alignment and neutral table surfaces; skip its persistent sidebar.
- [Cyberlock on Framer](https://www.framer.com/marketplace/templates/cyberlock/) informed a short security-category label and decisive opening; skip agency imagery and benefit modules.
- See [reference notes](docs/design-references/reference-notes.md) for the current site audit, citations, and rejected directions. Evidence to capture: desktop 1440, tablet 768, mobile 390, both themes; first-read hero, data density, report evidence, keyboard, forms, read-only and stale states. No deployment is part of this redesign.

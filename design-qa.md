# QoreGauntlet v3 — design QA and completion report

Historical report. For the latest redesign, see [v4 design QA](design-qa-v4.md).

December 2, 2026 · requested: redesign every web route, build, inspect in light and dark, and publish the feature branch without merging or deploying.

## Visual comparison

- **Source of truth:** [design.md](design.md). [Public v2 vs final v3](docs/design-references/screenshots/dashboard-v2-v3.webp) compares the brief’s starting point and the rendered implementation in one image. Desktop is above phone; left is v2 and right is v3. V2 is the baseline, not a fidelity target. The recording rounds have different live chain timestamps. No external template supplies the visual target.
- **Focused comparison:** [early v3 vs final v3](docs/design-references/screenshots/dashboard-iteration.webp) uses the same recorded data and side-by-side crops: 390 px above 768 px, before on the left. The final mobile first view includes all four verdicts and the attestation line; final tablet navigation uses two rows without clipping the Methodology link.
- **Dimensions:** Chromium 157, device scale factor 1. CSS viewport and source/implementation PNG dimensions match: desktop 1440 × 1000, tablet 768 × 960, phone 390 × 844. Pair images scale both sides proportionally for review; the original PNGs are unscaled in [the screenshot directory](demo/redesign-v3-shots/).
- **Coverage:** 30 route/theme/viewport captures (seven pages × desktop and phone × light and dark, plus dashboard tablet in both themes), and seven focused captures (attack outcomes, findings, local record, read-only explanation, invalid registration, stale chain read, and API unavailable). Inspected both theme contact sheets, the desktop and mobile comparisons, and focused screens for spacing, wrapping, colour, focus, density, and link visibility.

| Finding | Correction and retest |
|---|---|
| P2: phone proof panel ended below the first view | Compacted hero and table spacing and kept the Diana tag alongside its heading. Browser bounds check confirms the attestation line and four complete rows fit at 390 px in both themes. |
| P2: tablet Methodology link extended to x=779 at a 768 px viewport | Kept the full navigation on its own row until 1024 px. Both 768 px screenshots checked, no document overflow. |
| P2: mobile leaderboard’s at-risk column was clipped | Set mobile-only column proportions and made long names/amounts wrap. Both value columns now fit without horizontal scrolling at 390 px in both themes. |
| Console: default favicon request returned 404 | Added a native Next App Router icon. Final browser run reports no unexpected console errors. |

## Completion ledger

| Acceptance check | Status | Evidence |
|---|---|---|
| Design first | passed | `455b8b0` establishes v3 design and reference notes, before implementation commit `82e6dea`. |
| Build and types | passed | `cd apps/web && npm install` and `npm run build`; Next.js 14.2.35 compiled and generated 9/9 static pages, listing all seven UI pages and `/api/chain`. `npm run typecheck` passed after workspace dependencies were installed and `npm exec -- tsc -b packages/shared packages/scanner packages/engine apps/api --force` rebuilt clean declarations. Scanner synthetic rules: 4 passed, 15 filtered out. |
| Dashboard, ranking and environment | passed | Production-browser QA confirms VulnerableVault F, 0.8 QOR moved / 1.2 QOR at risk, and A / 0 QOR on the three hardened/registry rows; report IDs and tables use recorded data. Leaderboard keeps grade → moved → at risk → name. Local report shows ETH and local-only notice. |
| Data wiring and actions | passed | `git diff` confirms API client, proxies, and lockfile unchanged. Playwright clicks Run campaign on the hosted capability path, observes the explanation, and records **0 POSTs**. Invalid address link to the inline message and disabled submission checked. |
| Report evidence and Fix Kit | passed | Four explorer transaction URLs match API-recorded EVM/native hashes, registry address URL matches, and the clipboard contains the selected native hash. Scan basis, per-finding runtime outcomes, and all reported attack rows were checked. The rendered Solidity in each of the three panels matches its repository source byte for byte. |
| Resizing, accessibility, state | passed | `node demo/redesign-v3-qa.mjs`: 30 responsive/theme captures, no page overflow, light text contrast ≥ 14.54:1 and dark ≥ 13.22:1 across base surfaces. Keyboard skip-link lands on main; theme persists after reload; stale polling retains the last timestamp. Disconnected API shows no fabricated results; missing run has a branded 404. |
| No external write in QA | passed | Recorded API and chain were read only; no target was registered or campaign started. No app deployment or main merge is part of this work. |
| Unchanged paths | pending | No live registration submit, enabled campaign, or pending/failed runner state was exercised. No new campaigns were generated for visual testing. Explorer link construction checked against the recorded hashes, not an independent on-chain attestation audit. Full Foundry/runner suites not run. |

### Chain freshness regression (R-CHAIN-READ-1)

Test: require a numeric block height with an actual read timestamp; preserve `fetchCache = "force-no-store"` and `Cache-Control: no-store`. The RED case is the original response, which lacked `readAt`; the GREEN case is the same live read after the route change.

```text
RED    jq: false  (baseline /api/chain omitted readAt)
GREEN  jq: true   (new /api/chain includes readAt and numeric height)
GREEN  cache-control: no-store, max-age=0
PASS /api/chain: no-store; consecutive Diana reads 11121377 @ 2026-12-02T02:17:36.111Z → 11121378 @ 2026-12-02T02:17:37.263Z
```

To replay browser QA, start the production build with `QG_API_URL` pointing at the documented read-only API, then run `QG_API_URL=… node demo/redesign-v3-qa.mjs` from the root. Use an existing Playwright installation via `PLAYWRIGHT_MODULE` and an existing Chromium via `CHROMIUM_PATH` if not using Playwright defaults. The stale test blocks the refresh request after a real read; it does not invent a height. The offline capture uses a local instance pointed at an unavailable upstream.

## Scorecard evidence (not scored)

- **Engineering:** build, typecheck, byte-for-byte contract comparison, and browser action assertions above. `npm install` reported existing advisory findings; dependencies were not changed.
- **Design:** four measured verdicts visible at first contact, both-theme comparison, contrast and overflow evidence. Human acceptance is not inferred from screenshots.
- **Branding:** consistent shield mark, app icon, type hierarchy and palette in the comparison and route screenshots; no borrowed template assets.
- **Video:** out of scope; no video produced or verified.
- **Research:** dated Pinterest/Framer shortlists in [reference-notes.md](docs/design-references/reference-notes.md); results checked against the recorded Diana API.
- **Productivity:** design, implementation and verification commits; no second deployment or duplicated copy of the app.
- **Memory:** read core and retrieved design QA context before work. Proposed, not written: `orgmem add --type lesson --title 'Check all dashboard proof above the fold on mobile' --body 'Capture the first phone viewport; require every recorded comparison row and its evidence link to fit when the brief calls for one-screen proof.' --source 'qoregauntlet/design-qa.md#visual-comparison'`.

Next step: owner review of the feature branch and screenshot comparisons. No deployment was requested.

final result: passed

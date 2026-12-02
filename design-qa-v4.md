# QoreGauntlet v4 — design QA and completion report

December 2, 2026 · Branch `codex-redesign-v4`, based on v3 at `6121042`. Requested: translate Dub's visual language across all seven screens without changing the product's evidence or workflows, build and verify the result, and push the feature branch only.

## Design and page changes

[Design v4.0](design.md) was committed first at `01c76db`. The tested implementation is `c028c10`. The [reference notes](docs/design-references/reference-notes-v4.md) identify which decisions came from live Dub Home, Links, Analytics and its public Events UI, with computed colours, type and control measurements. Dub's public UI uses 14px/500 Inter, a 12px pill, `#fafafa` canvas, `#e5e5e5` rules and black/white 8px CTAs; its public display uses Satoshi. QoreGauntlet uses bundled Inter throughout, keeps the near-monochrome chrome, replaces line grids/washes with a quiet dot grid and uses an independently specified dark set. No Dub copy, brand assets, screenshots or code ship in the app.

| Route | Implemented and inspected |
|---|---|
| `/` | Centered category pill, invariant and action pair over restrained dots; raised Diana proof table before the existing chain status, targets and recent campaigns. |
| `/targets/[id]` | Neutral target identity, amount tiles and campaign tables. The read-only explanation opens under Run without making a request. |
| `/targets/new` | Input and choice rows use neutral borders, with a focused help card and red only on invalid fields. |
| `/runs/[id]` | Framed verdict metrics, divided two-column desktop/single-column phone attestation, neutral section links, status pills and readable evidence. Local reports stay labelled as local records. |
| `/leaderboard` | Neutral ranking callout and tabular amounts; both value columns fit, with amount and unit kept together on the recorded rows. |
| `/fix-kit` | Documentation-style links and quiet code frames with file labels/copy controls. Rendered code matches the three real repository sources. |
| `/methodology` | Consistent section links, scoped status pills and framed attack/scoring tables. Existing copy, order and limits remain. |

## Visual QA

- **Source visual truth:** [Dub home](https://dub.co/) for the hero/navigation frame and [Dub Events](https://assets.dub.co/cms/events-stream-dashboard-01.png) for product density; [design.md](design.md) defines intentional differences. I compared captured home screens side by side on desktop and phone and opened a focused comparison of Events rows and [QoreGauntlet outcomes](demo/redesign-v4-shots/report-outcomes-1440-light.png). The desktop Dub embedded preview did not settle in the capture; the published Events image supplied the table reference. This is a comparison of visual language, not pixel parity or an authenticated Dub UI audit. External captures were used for local review only.
- **Normalization and coverage:** Chromium `157.0.8103.38` and Playwright `1.65.2`, rendered against local `next start`. CSS and full PNG pixels at DPR 1: desktop `1440 × 1000`, tablet `768 × 960`, phone `390 × 844`. Both themes, seven routes, 42 baseline captures; 10 extra state/focus captures, including `1280 × 900` keyboard focus. I opened viewport/theme contact sheets and focused PNGs. Side-by-side desktop comparisons downscale both frames equally; phone crops retain their source size before display. Dub's Events artifact is a public raster with no authenticated CSS viewport; its focused comparison normalizes visible row width, not pixels.
- **Visual surfaces:** Inter loads without a fallback-only render. Display tracking and final line breaks, small UI optical weights, amount alignment and long monospaced values were inspected; measurements are not inferred from a font screenshot. White/near-black surfaces, 1px dividers, 8px actions, 14px frames and understated neutral shadows leave the grades and outcome pills as the coloured data. The original shield/Lucide icons stay crisp; the proof is a real table, not borrowed imagery. QoreGauntlet copy and the view order remain intact. Only intentional source differences remain: product-specific proof and language, a visible two-row phone nav, a quieter dot grid, no gradients and a separately designed dark mode.
- **Committed evidence:** [all captures](demo/redesign-v4-shots/), [v3 versus v4](demo/redesign-v4-shots/comparison-v3-v4.webp), [focused before/after](demo/redesign-v4-shots/comparison-v4-refinements.webp), [phone attestation](demo/redesign-v4-shots/report-attestation-390-light.png), [invalid registration](demo/redesign-v4-shots/register-validation-390-light.png), and [keyboard focus](demo/redesign-v4-shots/dashboard-focus-1280-light.png).

| Finding | Correction and retest |
|---|---|
| P2: phone invariant split “PQ-hardened” or left “contract.” alone on line five | Keep the compound intact and set the 390px display to 34px. The final light/dark phone views balance four lines and retain the proof footnote above the fold. Browser asserts the line count and proof bounds. |
| P2: tablet leaderboard split short amounts from QOR | Reserve 88px for both amount columns at tablet width and retain wrapping for exceptional lengths. The final table fits, and the browser verifies short amounts on one line at every captured width in both themes. |

## Completion ledger

| Acceptance check | Status | Evidence on tested implementation |
|---|---|---|
| Design first; correct base | passed | `git merge-base HEAD codex-redesign-v3` gives `6121042`; design `01c76db` precedes implementation `c028c10`. |
| Install, production build, typechecks | passed | `npm install`; `(cd apps/web && npm run build)` compiled with Next.js `14.2.35`, checked types and generated `9/9` static entries; `npm run typecheck`; `npm exec -- tsc --project apps/web/tsconfig.json --noEmit --incremental false`; `git diff --check`. |
| Responsiveness and accessibility | passed | `node demo/redesign-v4-qa.mjs`: 42 baseline captures, no document overflow, 44px navigation height, all Diana verdicts above the fold, visible skip-link moves focus to main, dark preference persists. Reduced-motion CSS removes shared component transitions; shared button/table hover rules require a fine pointer. Computed primary contrast `16.44:1` light, `15.61:1` dark; minimum measured secondary/semantic text `5.51:1` and `6.69:1`. |
| Hosted capability and recorded results | passed | Production web reads the documented hosted API at `qoregauntlet-api-arinzechristian.vercel.app`, which reports `campaigns: read-only`. Clicking Run opens the [explanation](demo/redesign-v4-shots/target-read-only-1440-light.png) and the POST counter remains **0**. Historical dashboard rows show F / 0.8 QOR of 1.2 QOR, then three A / 0 QOR rows. No synthetic result or campaign creation. |
| Fresh and stale chain readings | passed | The same browser page sees `qorechain-diana` advance from `11123344` at `2026-12-02T03:05:32.044Z` to `11123358` at `2026-12-02T03:05:51.579Z`; both responses say `no-store`. For [stale QA](demo/redesign-v4-shots/dashboard-stale-1440-dark.png), block polling only after a real read; the last timestamp stays intact. `/api/chain` retains `fetchCache = "force-no-store"` unchanged. |
| Attestation, reports, and Fix Kit | passed | Visible registry address/run ID/report hash and record + attest EVM/native pairs match the API record and expected explorer URLs; clipboard matches the selected native hash. Scan basis, per-finding runtime outcomes and all 12 outcome rows survive. [Local run](demo/redesign-v4-shots/report-local-1440-light.png) shows ETH and no testnet attestation. The three code panels match repository sources byte-for-byte. |
| Form, empty state and error boundaries | passed | Selecting the custom contract option and entering an invalid address leaves submit disabled and associates its inline error with the field. The disconnected upstream shows [no attested results](demo/redesign-v4-shots/dashboard-unavailable-390-light.png), not substitute values. No unexpected browser console errors. |
| API and campaign machinery unchanged | passed | `git diff --exit-code codex-redesign-v3 -- apps/web/app/api apps/web/src/lib/api.ts apps/web/src/lib/contractSources.ts apps/web/scripts apps/web/src/components/RunCampaignButton.tsx contracts`. |
| Dependency audit | failed (baseline, out of scope) | `npm audit --package-lock-only --json`: 12 advisories (3 moderate, 6 high, 3 critical); same advisory set in the v3 lockfile after ignoring npm's workspace-specific directness/remediation metadata. Inter is the only lockfile addition. No unrelated version upgrades. |
| Live mutations and independent checks | pending (not exercised) | No live register submit, enabled campaign, new transaction, full backend test suite, or authenticated Dub UI. Explorer URLs were checked against API records, not used as a second independent attestation audit. Chromium-only visual QA. |

**Replay:** from the root, set `QG_API_URL=https://qoregauntlet-api-arinzechristian.vercel.app` for both the local production server (`npm run start --workspace @qoregauntlet/web`) and `node demo/redesign-v4-qa.mjs`. Set `QG_WEB_URL` if not using the default port. An existing Playwright ESM module and Chromium can be provided with `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH`; they are not app dependencies. To include offline QA, set `QG_EMPTY_WEB_URL` to a second local `next start` pointed at a non-listening loopback port (used `127.0.0.1:1`). Browser routing aborts and counts any attempted POST.

## Scorecard Evidence

- **Engineering:** production build, separate typechecks, zero write requests, exact source and hash comparisons; existing advisory set disclosed.
- **Design:** normalized comparisons, two measured before/after fixes, 42 route/theme/width views and contrast evidence. Owner preference is not independently verified.
- **Branding:** retained QoreGauntlet's own name and shield; consistent monochrome favicon, nav mark and data semantics. No originality claim based on resemblance to a reference.
- **Video:** not in scope, not produced or verified.
- **Research:** browser-computed and screenshot observations, three Pinterest queries, five Framer live previews and stated limitations in [reference notes](docs/design-references/reference-notes-v4.md).
- **Productivity:** design, implementation and evidence landed as separate commits; only the feature branch is eligible for publication. No merge, deployment or settings change requested.
- **Memory:** used core and retrieved design QA/research guidance. Proposed, not written: `orgmem add --type lesson --title 'Check value and unit together in responsive evidence tables' --body 'Owner: frontend maintainer. Scope: numeric evidence tables. Reserve width for short amount+unit pairs; keep a wrapping fallback for exceptional values. Review when columns or precision change. Example: 1.2 QOR stays on one line at 768px.' --source 'qoregauntlet/design-qa-v4.md#visual-qa'`.

Next step: review the feature branch and its comparisons. Keep package remediation and any deployment separate from this redesign.

final result: passed

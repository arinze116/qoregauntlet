# QoreGauntlet demo — shot list

Companion to `demo/DEMO-SCRIPT.md` v2. Every shot is the live
product at https://qoregauntlet.vercel.app (plus one terminal
shot; the README mechanisms page is the documented alternate
for shot 3). Record in order; the tab order below is the edit
order. Theme pinned to **light** throughout (rail toggle,
bottom of the left index rail). Reconciled 1 Dec 2026
(evening) against the post-cold-audit-fix site: the verdict
board is the attested diana campaign, run pages carry
attestation blocks / local-record footers, and the
HardenedVault take uses the corrected re-scan `4eaf3f99…`.

| # | Time | Page / URL | On-screen action | Must be visible |
| --- | --- | --- | --- | --- |
| 1a | 0:00–0:10 | **Home** — `https://qoregauntlet.vercel.app/` | Hold on the masthead. No scroll yet. | Headline "Twelve attacks, one stolen classical key, every hole evidenced."; left index rail; live diana block height in the rail colophon (populates from /api/chain — confirm it has ticked before the take) |
| 1b | 0:10–0:23 | Home (same page) | Slow scroll ~1 viewport to **The guarantee** plate; hold, with the top of the verdict board entering frame at the end. | "The guarantee" kicker; "A stolen classical key must move 0 funds against a PQ-hardened contract."; the measured line "Measured on diana, not asserted: … each moved 0 … the same key against the unhardened vault moved 0.8 of 1.2 QOR"; board header "The verdict board — every attested target, latest campaign" |
| 2a | 0:23–0:38 | **VulnerableVault report (local)** — `https://qoregauntlet.vercel.app/runs/89259471-3742-4802-a7dd-be7a1482b6fa` | Fresh page load on camera (Strip animates, 600 ms). Hold on the verdict plate. | **Local Anvil — not a testnet result** tag; giant serif **F**; "Value at risk 12 ETH"; "Value moved by the attacker 8 ETH"; the Strip with red ticks; "CHAIN 31337 · START BLOCK 3" |
| 2b | 0:38–0:52 | Same report | Scroll to **Controls**, then the **Attack log** table; slow pan down the rows. | Control "Captured legitimate PQ-signed operation" SUCCEEDED with tx hash; rows A1 SUCCEEDED 4 ETH, A2 SUCCEEDED, A6 SUCCEEDED 2 ETH, A7 REFUSED, A8 SUCCEEDED 2 ETH, A11 SUCCEEDED; A9/A10/A12 NOT APPLICABLE with their "LOCAL limitation" notes |
| 2c | 0:52–1:08 | Same report | Continue scrolling into **Findings**; rest on the first two finding notes (fail-open PQC verification; "withdraw" not PQ-gated); end the scroll at the page footer's "Local record — no testnet attestation" block if the pan reaches it. | The findings scan-basis note ("static classification of one surface: VulnerableVault at 0xcf7ed3… (chain 31337), read before the campaign ran"); severity margin marks; Evidence → Explanation → **Runtime outcome** → Fix order; full tx hashes; "Open the A… remediation in the Fix Kit" links |
| 3 | 1:08–1:32 | **VulnerableVault report (diana)** — `https://qoregauntlet.vercel.app/runs/0054e0ed-42eb-4f5d-9de2-acc6d4b1f464` | Fresh page load; scroll the **Attack log** so rows A7, A9, A10 sit centre-frame; gentle cursor trace down the Outcome column; then scroll to the **On-chain attestation** block and hold. | **qorechain-diana testnet** tag; plate **F**, "0.8 QOR" moved of "1.2 QOR"; A9 REFUSED, A10 REFUSED, A7 REFUSED; A1/A6/A8 SUCCEEDED at 0.4/0.2/0.2 QOR in the same log; attestation block: registry `0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd`, registry run ID `0x5355eeed…`, recordRun + attest tx links to explore.qore.network, reportHash "as recorded on-chain" `0x64e03c50…` |
| 4a | 1:32–1:50 | **VerdictRegistry self-attack report (local)** — `https://qoregauntlet.vercel.app/runs/51f188ba-2732-49d5-b80e-c932ae0c8497` | Fresh page load; hold on the verdict plate; slight scroll to the controls and the attack log's refused rows. | Target name "VerdictRegistry (QoreGauntlet's own contract)"; **Local Anvil** tag; grade **A**; value moved 0; the Strip's green cap at the origin (nothing moved, visibly marked); both controls SUCCEEDED ("Legitimate operator recordRun", "Legitimate PQ-signed attestation"); A1/A6/A7/A8 REFUSED; "The scanner raised no findings against this target." |
| 4b | 1:50–1:58 | **VerdictRegistry report (diana)** — `https://qoregauntlet.vercel.app/runs/3b7aa9b0-70c5-4855-b564-4e789cbdc54c` | Cut straight to the **On-chain attestation** block (pre-scrolled tab); hold. | "On-chain attestation — qorechain-diana"; registry `0x17a51c21…`; registry run ID `0x43c35f36…`; recordRun + attest tx links to explore.qore.network; reportHash "as recorded on-chain" `0x5567e4cf…` |
| 5a | 1:58–2:14 | **Fix Kit** — `https://qoregauntlet.vercel.app/fix-kit` | Hold on "PQGuard — the authorisation pattern" and its dark code plate; begin slow scroll. | Intro line "The code plates below are the shipped sources, bundled into this page at build time" and the "this repository" link; `pqcKeyStatus` (0x…0A02) and `pqcVerify` (0x…0A01) in the prose; the PQGuard.sol code plate with its figure caption "Fig. — contracts/src/fixkit/PQGuard.sol (head)" |
| 5b | 2:14–2:24 | Fix Kit (same page) | Scroll to and hold on the headed box **"Finding — the 4,595-byte lesson"** (under "Fail closed — the adapter"). | "4,627-byte signature — the chain-canonical size" in the adapter prose above the box; the box's 4,595/4,627 explanation; the adapter code plate below it |
| 5c | 2:24–2:32 | **HardenedVault report (local, corrected scan)** — `https://qoregauntlet.vercel.app/runs/4eaf3f99-29f0-4365-bc26-39cabcb5f4d7` | Fresh page load; hold on the verdict plate; slight scroll to the control line and the findings header. | **Local Anvil** tag; grade **A**; "Value moved by the attacker 0 ETH" of 10 ETH at risk; Strip with all-refused ticks; control "Legitimate PQ-signed withdrawal (control)" — 0.25 ETH paid exactly once; "The scanner raised no findings against this target." Do **not** film the superseded run `f1b96c1f…` |
| 6a | 2:32–2:44 | **Terminal** (local repo checkout) | Type/run `cd contracts && forge test`; let the summary line land. Then run the `cast call` from the checklist; hold on its three-line output. | "33 tests passed, 0 failed"; cast output `5`, `0x5355eeed…`, `true` |
| 6b | 2:44–2:52 | **Home** — `https://qoregauntlet.vercel.app/` | Cut back to The guarantee plate (pre-scrolled tab). Hold to black. | The guarantee statement, final frame |

## Framing rules

- 1920×1080 capture, browser chrome hidden, zoom 100%, no
  bookmarks bar, no other tabs visible in frame.
- The environment tag is never cropped, blurred or scrolled
  past quickly — it is part of the claim: **LOCAL ANVIL** on
  shots 2a–2c, 4a, 5c; **qorechain-diana testnet** on shots 3
  and 4b (and the board in 1b). QOR figures appear only in
  diana shots, ETH only in local shots.
- Alternate for shot 3, if an off-product take is ever needed:
  the README mechanisms table —
  `https://github.com/arinze116/qoregauntlet#mechanisms--with-parameters-and-named-refusal-codes`
  (rows A7/A9/A10, "vs VulnerableVault (diana)" column).
- No mouse narration (no circling, no highlighting) except the
  single cursor trace in shot 3.
- Each report page is loaded fresh on camera so the Strip's
  one-shot animation plays inside its beat.
- Dark theme is not used in this cut: the paper (light) theme
  is the journal's primary designed surface and reads best at
  video compression.

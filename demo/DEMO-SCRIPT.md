# QoreGauntlet — demo video script (≤ 3 minutes)

**Version 2 — rewritten 1 December 2026 for the redesigned site**
("The Evidence Journal", design.md v2.0, live at
https://qoregauntlet.vercel.app). Version 1 was written against the
retired v1 UI and a pre-deployment world; see "What changed and
why" at the end of this file. **Visual cues and presenter notes
reconciled the same evening against the post-cold-audit-fix live
site** (diana campaign seeded as the headline board, attestation
blocks, corrected HardenedVault scan) — narration unchanged in
this pass; see the reconciliation note at the end.

**Format:** screen recording of the actual live product plus
presenter voiceover. **Total runtime 2:52** (fest limit 3:00).
Narration below is final, word-for-word; timings assume a measured
~150 words/minute delivery. Every number spoken is registered in
`docs/CLAIM-LEDGER.md` and was re-verified against it for this
rewrite (audit notes at the end of this file).

**The honesty rule of this video:** the live site serves **both**
campaigns, and every report page carries its environment tag.
The home verdict board *is* the diana campaign (attested, QOR);
diana report pages carry an **On-chain attestation** block with
the registry address and explorer-linked record/attest
transactions; local report pages are tagged **LOCAL ANVIL — not
a testnet result** and close with a "Local record — no testnet
attestation" footer. The tag stays visible, never cropped.
Diana numbers are spoken only over surfaces that print them
(the guarantee plate, the diana report pages); the local
reports carry the detailed per-finding evidence, with the
local/testnet distinction spoken aloud in Beat 2. The closing
terminal beat re-checks a diana grade on-chain. Narration never
presents a local figure as a testnet result or vice versa.

**Before recording:** no local servers are needed — record
against the live site. Pre-flight every URL in
`demo/SHOT-LIST.md` (expected content is listed per shot) and pin
the site theme to **light** (the journal's paper theme) via the
rail toggle before the first take. Full session requirements:
`demo/RECORDING-CHECKLIST.md`.

---

### Beat 1 — 0:00–0:23 — The guarantee (home page)

*On screen: https://qoregauntlet.vercel.app/ — the masthead
("Twelve attacks, one stolen classical key, every hole
evidenced."), then a slow scroll to **The guarantee** plate;
the verdict board directly below it is the diana campaign
itself (F at 0.8/1.2 QOR, A/A/A at 0). The diana block height
ticks in the left rail.*

> "This is QoreGauntlet, a Q-Day attack simulator for QoreChain
> dApps. It exists to test one guarantee: a stolen classical key
> must move zero funds against a post-quantum-hardened contract.
> Measured on the diana testnet — not asserted — the three
> hardened targets each moved zero. The same key against the
> unhardened vault moved 0.8 of 1.2 QOR."

### Beat 2 — 0:23–1:08 — The attack, in full (VulnerableVault report)

*On screen:
https://qoregauntlet.vercel.app/runs/89259471-3742-4802-a7dd-be7a1482b6fa
— the verdict plate (giant serif **F**, "Value at risk 12 ETH",
"Value moved by the attacker 8 ETH", the Strip filling red),
the **Local Anvil — not a testnet result** tag beside the
title, then a slow scroll through the attack log and into the
findings: each opens with the scan-basis note (which surface,
which chain, read before the campaign ran), shows its
transaction hash, and closes with a "Runtime outcome" block.
The page footer is the "Local record — no testnet attestation"
block.*

> "Here is that campaign's full report, run against the
> reference vault. This run is local — labelled Local Anvil on
> the page; the diana run is attested on-chain, and we check it
> ourselves at the end. The attacker holds only the classical
> key. A1, a privileged withdraw: four ether. A2 rotates the
> owner to the attacker's accomplice. A6 replays one captured
> post-quantum signature twice — two more ether, because the
> digest bound no nonce and no deadline. A8: a clone with a dead
> verifier accepts a garbage signature — two more. A11 pauses
> the vault and locks everyone's funds. Total: eight of twelve
> ether moved. Grade F. Every finding carries the transaction
> hash that proves it."

### Beat 3 — 1:08–1:32 — The refusals only QoreChain can give (diana VulnerableVault report)

*On screen:
https://qoregauntlet.vercel.app/runs/0054e0ed-42eb-4f5d-9de2-acc6d4b1f464
— the diana campaign's own report (tag: **qorechain-diana
testnet**; plate: **F**, 0.8 of 1.2 QOR). Scroll the attack
log so the A7, A9 and A10 **REFUSED** rows sit centre-frame —
the same rows show A1/A6/A8 SUCCEEDED at 0.4/0.2/0.2 QOR —
then rest on the **On-chain attestation** block: registry
0x17a51c21…, recordRun and attest transactions linked to
explore.qore.network, the report hash "as recorded on-chain".
(The README's A1–A12 mechanisms table at
github.com/arinze116/qoregauntlet prints the same rows and
remains the alternate take if a shot is needed off-product.)*

> "Three attacks exist only on QoreChain — and there, the chain
> itself refuses them. A9, window abuse: calls outside the
> window's scope were rejected at admission; no transaction
> exists. A10, a classical-only send on the Native lane: refused
> by the chain. And A7, a stale key after a real on-chain
> rotation: refused on all four targets."

### Beat 4 — 1:32–1:58 — It attacks itself (VerdictRegistry report)

*On screen:
https://qoregauntlet.vercel.app/runs/51f188ba-2732-49d5-b80e-c932ae0c8497
— the VerdictRegistry's own local report: verdict plate **A**,
zero moved, the Strip's green cap at the origin, both controls
SUCCEEDED, "The scanner raised no findings against this
target." On the final sentence, cut to the registry's diana
report —
https://qoregauntlet.vercel.app/runs/3b7aa9b0-70c5-4855-b564-4e789cbdc54c
— and its **On-chain attestation** block (registry run ID
0x43c35f36…, report hash 0x5567e4cf… as recorded on-chain):
the local page's own footer says "no testnet attestation", so
the attestation claim lands on the page that proves it
(ledger rows 9 and 28).*

> "Then we ran the gauntlet on ourselves. The first self-attack
> graded our own Verdict Registry F: recording a run was gated
> to the operator's classical key alone, so a forged record
> succeeded. We fixed it — recording now demands the operator's
> post-quantum signature over the full payload — added three
> regression tests, and re-ran. The registry now grades A, and
> its verdict is attested on-chain like every other."

### Beat 5 — 1:58–2:32 — The Fix Kit, and the 4,627-byte lesson (fix-kit page → HardenedVault report)

*On screen: https://qoregauntlet.vercel.app/fix-kit — the
PQGuard section and its code plate (the plates are the shipped
sources, bundled into the page at build time; the intro links
the repository); scroll through the adapter prose ("4,627-byte
signature — the chain-canonical size") to the headed box
**"Finding — the 4,595-byte lesson"**; then cut to
https://qoregauntlet.vercel.app/runs/4eaf3f99-29f0-4365-bc26-39cabcb5f4d7
— the HardenedVault verdict plate: **A**, zero moved of
10 ETH, the legitimate PQ-signed control paid exactly once,
every attack REFUSED or NOT APPLICABLE, and "The scanner
raised no findings against this target." (This is the
corrected re-scan; the earlier run `f1b96c1f…` was scanned
from the empty subclass alone and is superseded — do not
film it.)*

> "Every finding names its fix. The Fix Kit is one pattern:
> read the key live from the chain registry, verify the ML-DSA
> signature on-chain with pqcVerify, bind the digest to chain,
> contract, operation, nonce and deadline — and fail closed.
> The page also records our finding for the QoreChain team: the
> chain's canonical signature is 4,627 bytes, not the textbook
> 4,595 — our first adapter enforced the wrong size and
> reverted every genuine signature. Same vault, same attacker,
> same catalogue, with the pattern applied: zero moved.
> Grade A."

### Beat 6 — 2:32–2:52 — Verify it yourself (terminal → home page)

*On screen: a terminal in the repository — `forge test` passes,
then the `cast call` below returns the VulnerableVault grade
from the on-chain registry. Final frame: back on the home
page's guarantee plate.*

> "Don't take this video's word for it. The contract tests run
> from the repository — thirty-three of thirty-three. And the
> diana grades sit in the on-chain registry, readable by
> anyone: this call returns grade F for the vulnerable vault,
> attested. QoreGauntlet: don't claim post-quantum. Prove it."

**[End at 2:52]**

---

## Presenter notes (not read aloud)

- Run IDs on the live site (verified against the live API,
  1 Dec evening). **Diana (attested)** — these four are the
  home page's verdict board: VulnerableVault
  `0054e0ed-42eb-4f5d-9de2-acc6d4b1f464` (grade F, 0.8 of
  1.2 QOR), HardenedVault `0150ab92-b934-46d9-be0c-3a4cecef8604`
  (grade A, 0 of 1.0 QOR), PQVault
  `e35dc505-e3cc-414d-9500-0982f1c04817` (grade A, 0 of
  1.0 QOR), VerdictRegistry `3b7aa9b0-70c5-4855-b564-4e789cbdc54c`
  (grade A, 0 moved). **Local (Anvil)** — reached via each
  target's history, not the board: VulnerableVault
  `89259471-3742-4802-a7dd-be7a1482b6fa` (grade F, 8 of 12 ETH),
  HardenedVault `4eaf3f99-29f0-4365-bc26-39cabcb5f4d7`
  (grade A, 0 of 10 ETH, corrected scan, 0 findings),
  VerdictRegistry self-attack
  `51f188ba-2732-49d5-b80e-c932ae0c8497` (grade A, post-fix),
  PQVault self-attack `8f47c822-1b66-4bbe-8bbd-eeab13c89df8`
  (grade A, 0 of 10 ETH). **Do not use** HardenedVault
  `f1b96c1f-343e-4c83-9c6f-d79946af479d`: its surface was
  mis-scanned (empty subclass alone, false UNGUARDED
  findings); it remains in the target's history, disclosed
  in the claim ledger, superseded by `4eaf3f99…`. Fresh
  duplicate local runs (`efcd74bf…`, `aff00636…`,
  `bebaff3f…`, regenerated with the fixed scanner) also
  exist and head the recent-campaigns ledger; the IDs above
  are the canonical takes.
- The Strip animates once on page load (600 ms). Load each
  report page ~1 s before its beat's narration starts so the
  animation plays on camera, not before it.
- If a segment runs long, cut from Beat 5's narration (drop the
  4,627-byte sentences), never from the attack evidence
  (Beat 2) or the on-chain check (Beat 6).
- The closing `cast call` (from README "Reproduce"):
  `cast call 0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd
  "latestGrade(address)(uint8,bytes32,bool)"
  0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb --rpc-url
  https://evm-testnet.qore.host` → expected output: `5`
  (grade F), the run hash `0x5355eeed…`, `true` (attested).
  Run it once before recording to warm the path; the take must
  show a live invocation, not a screenshot.

## What changed from version 1, and why

1. **The diana campaign now leads.** Version 1 was written
   before the testnet deployment landed; its presenter notes
   said the on-screen reports were local "because live diana
   execution requires the funded, fest-registered testnet
   account". That is stale: the diana campaign ran on
   1 December 2026 and all four verdicts are attested on-chain
   (claim ledger rows 6–9). The new spine is the fest's actual
   headline: the invariant, the diana measurement, the
   QoreChain-only refusals, then the local reports as the
   detailed evidence — with the local/testnet distinction
   spoken aloud in Beat 2 instead of buried in presenter notes.
2. **Every visual cue rewritten for the Evidence Journal.**
   Version 1's tab order and screen descriptions belonged to
   the retired v1 UI. The new cues name what the redesigned
   site actually shows: the masthead, the guarantee plate, the
   verdict board, the verdict plate with the Strip, findings as
   journal notes (Evidence → Explanation → Fix), the fix-kit
   page's headed "Finding — the 4,595-byte lesson" box, and the
   rail's live diana block height.
3. **New beats for the spine.** Version 1 had no refusal beat
   (A9/A10/A7 — the outcomes only QoreChain produces) and folded
   proof into the self-attack closer. The rewrite gives the
   refusals their own beat (Beat 3, over the README's diana
   outcome table) and ends on verification instead of assertion
   (Beat 6: test suite + a live on-chain read).
4. **The self-attack beat now names the mechanism of the fix**
   (the operator's PQ signature over the full record payload,
   `OP_RECORD_RUN`) and the three regression tests, matching
   README and the ledger.
5. **Runtime discipline kept:** 2:50 → 2:52, still inside the
   fest's 3-minute limit with margin.

## Reconciliation against the fixed live site (1 Dec 2026, evening)

The cold-audit fix batch landed after this script was written.
Cues and notes above were re-checked against the live API and
pages; **no narration text and no spoken number changed** —
every figure was re-verified against the post-fix
`docs/CLAIM-LEDGER.md`, including its per-run recount section.
What moved:

1. **The headline board is now the diana campaign.** The API
   seeds the four attested diana runs; the home verdict board,
   the "Run a campaign yourself" plates and the guarantee
   plate all cite the same QOR figures. The honesty rule at
   the top of this script was rewritten accordingly (it
   previously described the report pages as local-only).
2. **Beat 3's surface moved on-product.** The diana
   VulnerableVault report now prints the A7/A9/A10 REFUSED
   rows in its own attack log and carries the attestation
   block, so the beat films the product instead of the
   README; the README table remains the alternate take.
3. **Beat 4 gained a closing cut** to the registry's diana
   report attestation block, because the local report now
   prints a "Local record — no testnet attestation" footer:
   the beat's final sentence ("attested on-chain") must land
   on the page that proves it (ledger rows 9, 28).
4. **Beat 5's HardenedVault run was superseded.** Run
   `f1b96c1f…` was scanned from the empty `HardenedVault.sol`
   subclass alone and carried false UNGUARDED findings; the
   corrected re-scan `4eaf3f99…` (full source set, 0
   findings, same grade A / 0 of 10 ETH) is the filmed run.
5. **Run pages gained the elements the cues now name:**
   scan-basis notes and per-finding "Runtime outcome" blocks,
   the surface map's "Executed in this run" column, the
   local/attestation footers, and the Fix Kit's bundled
   shipped sources (no more "source unavailable").

## Number audit (against docs/CLAIM-LEDGER.md, 1 Dec 2026)

| Spoken figure | Ledger row | Verdict |
| --- | --- | --- |
| Invariant: 0 moved vs PQ-hardened | 1 | ✓ |
| Diana: 3 hardened targets moved 0 | 7, 8, 9 | ✓ |
| Diana VulnerableVault: 0.8 of 1.2 QOR, grade F | 6 (and `scripts/testnet/reports/vulnerable.json`: 0.8e18 of 1.2e18 wei) | ✓ |
| Local VulnerableVault: grade F, 8 of 12 ETH | 14 | ✓ |
| Local per-attack: A1 4 ETH, A6 2 ETH, A8 2 ETH | Row 14's source (store run `89259471…`), read off the live report's attack log | ✓ |
| A2 owner rotation, A11 pause succeeded | 6 (diana), 14's source (local) | ✓ |
| A9 REFUSED at admission, no tx | 10 | ✓ |
| A10 REFUSED by the chain | 11 | ✓ |
| A7 REFUSED on all four targets | 12 | ✓ |
| Self-attack: Registry F → fix → A; 3 regression tests | 16, 17, 2 | ✓ |
| Beat 3 on-screen: diana VV counts 5/3/4, attestation block (registry run `0x5355eeed…`, hash `0x64e03c50…`) | 6, 28 + recount (`0054e0ed…`) | ✓ |
| Beat 4 closing visual: diana Registry attestation (run `0x43c35f36…`, hash `0x5567e4cf…`) | 9, 28 + recount (`3b7aa9b0…`) | ✓ |
| Beat 5 on-screen: HV corrected re-scan, 0 findings, 0/6/6 | Recount (`4eaf3f99…`) | ✓ |
| ML-DSA-87 signature: 4,627 chain-canonical vs 4,595 textbook | 33 | ✓ |
| forge 33/33 | 2 | ✓ |
| 12-attack catalogue | 40 | ✓ |

No spoken number was found missing from, or disagreeing with,
the ledger. One framing correction was required (not a number):
version 1's presenter notes described the diana deployment as
not yet landed — superseded by the deployment of 1 December
2026; the notes above replace it.

# QoreGauntlet — demo video script (≤ 3 minutes)

**Format:** screen recording of the actual product (web platform +
campaign reports), presenter voiceover. Total runtime target **2:50**.
Every number spoken below comes from a real campaign run recorded in
docs/VERIFICATION.md — the reference-vault campaigns (local Anvil,
labelled LOCAL on screen and in the reports) and the self-attack
campaigns. Nothing is mocked up for the camera: the demo navigates to
reports the engine actually produced.

**Before recording:** API seeded (`cd apps/api && npm run seed &&
npm start`, port 4020) and web running (`cd apps/web && npm start`,
port 3020). Open tabs in order: home → VulnerableVault report →
/fix-kit → HardenedVault report → VerdictRegistry self-attack report.

---

### 0:00–0:20 — The problem (home page)

> "QoreChain protects its Native lane with two signatures — classical
> plus post-quantum. But inside an open EVM window, contracts that
> trust `msg.sender` hand everything to the classical key alone — the
> key a quantum computer will derive, and the key that leaks today.
> This is QoreGauntlet: it attacks your dApp with that stolen key,
> before anyone else does."

### 0:20–1:15 — The attack (VulnerableVault report, run 89259471)

Scroll the finding list slowly; each finding shows its transaction
hash.

> "We point it at a vault with five typical holes. The attacker has
> only the classical key. Attack A1: a plain withdraw — four ether,
> gone. A2: the owner is rotated to the attacker's accomplice. A6: one
> captured post-quantum signature, replayed twice — two more ether,
> because the signature bound no nonce and no deadline. A8: against a
> clone whose verifier is dead, a garbage signature is accepted —
> two more ether. A11 pauses the vault and locks everyone's funds.
> Total: **eight of twelve ether moved, grade F** — and every line of
> that report carries the transaction hash that proves it."

### 1:15–1:45 — The fix (/fix-kit page)

> "Each finding links to its fix. The Fix Kit is one pattern, applied
> everywhere: read the key from the chain's registry, verify the
> ML-DSA signature on-chain with `pqcVerify`, bind the signature to
> the chain, the contract, the operation, a nonce and a deadline —
> and fail closed if verification is impossible. The hardened vault
> is the same vault with that pattern applied."

### 1:45–2:30 — The re-attack (HardenedVault report, run f1b96c1f)

> "Same attacker, same key, same catalogue. Withdraw with a garbage
> signature: reverted. Owner rotation: reverted. The replay: reverted
> — the nonce had moved. Stale key after rotation: refused. Dead
> verifier: the call fails closed. One legitimate post-quantum-signed
> withdrawal succeeds — exactly once. **Zero value moved. Grade A.**"

### 2:30–2:50 — Proof, and the part we're proudest of (VerdictRegistry self-attack report, run 51f188ba)

> "Every run is recorded in an on-chain verdict registry, attested
> with a post-quantum signature. And we ran the gauntlet on ourselves:
> the first self-attack caught a real hole in our own registry —
> recording was classical-only, grade F. We fixed it, added the
> regression tests, and re-ran: **grade A**. QoreGauntlet: don't claim
> post-quantum. Prove it."

**[End at ≈2:50]**

---

## Presenter notes (not read aloud)

- The on-screen reports are labelled **LOCAL ANVIL** — that label
  stays visible; do not crop it out. The campaigns were executed on a
  local chain against MockPQC because live diana execution requires
  the funded, fest-registered testnet account (docs/VERIFICATION.md).
  If the diana deployment has landed by recording day, re-seed from
  the testnet runs and update the four run IDs and this note in the
  same commit — never mix local numbers with testnet claims.
- Run IDs referenced: VulnerableVault `89259471-3742-4802-a7dd-be7a1482b6fa`
  (grade F, 8 of 12 ETH), HardenedVault `f1b96c1f-343e-4c83-9c6f-d79946af479d`
  (grade A, 0 moved), VerdictRegistry self-attack
  `51f188ba-2732-49d5-b80e-c932ae0c8497` (grade A, post-fix),
  PQVault self-attack `8f47c822-1b66-4bbe-8bbd-eeab13c89df8`
  (grade A, 0 of 10 ETH).
- If a segment runs long, cut from the fix-kit narration (1:15–1:45),
  never from the attack or re-attack evidence.

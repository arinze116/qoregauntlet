# QCAI two-stage audit — status: PENDING (awaiting dashboard sign-in)

**This audit has NOT been run yet.** No QCAI report exists for
QoreGauntlet, and nothing in this repository should be read as one.
This file records exactly how the audit is accessed, the steps to run
it, and — ready for the reports — the post-quantum design explanation
the fest FAQ asks EVM projects to include. When the runs are done, the
finding-by-finding mapping table at the bottom is filled in and the
two dated PDF reports are filed in `docs/audit/`.

## How the QCAI audit is accessed (investigated 1 December 2026)

Sources: fest Builder FAQ (build.qorechain.io/faq, section "QCAI audit
(Post-Quantum dApp track)") and the official documentation page
"Contract Auditor" (docs.qorechain.io/dashboard/contract-auditor/).

- The tool is the **QCAI Contract Auditor** — in the QoreChain
  Dashboard sidebar under **Build → AI Audit**.
- URL: **https://dashboard.qorechain.io/audit**
- **Sign-in is required to run an audit.** The docs state it plainly:
  "Sign in (required) and open AI Audit" and "Account: sign-in is
  required to run an audit." Only the public audits list
  (`dashboard.qorechain.io/audits`) and public reports
  (`/audits/<id>`) are readable without an account.
- Because running an audit needs the project owner's own dashboard
  sign-in, it cannot be run from an unattended environment. It has
  **not** been worked around, and no other tool's output has been
  substituted for it.
- Cost: the first audit each UTC day is free. Further audits the same
  day cost test QOR on testnet (a "Confirm Security Audit" dialog shows
  the Audit Cost); on mainnet, further audits wait for the next UTC
  day. QoreGauntlet has four production contracts, so Stage 1 is
  either four free daily runs on consecutive days or test-QOR-paid
  runs — the owner's choice at run time.
- Reports are private by default; the owner can switch a report
  public from its page (`/audits/<id>`). Your own reports are under
  **Profile → Audited**.

## Exact steps to run Stage 1 and Stage 2

For each contract, in this order: `contracts/src/fixkit/PQGuard.sol`,
`contracts/src/fixkit/PQVault.sol`,
`contracts/src/registry/VerdictRegistry.sol`,
`contracts/src/pqc/QoreChainPQCAdapter.sol`.

1. Sign in at https://dashboard.qorechain.io/audit (Build → AI Audit).
2. **Blockchain:** select the EVM/Solidity setting — e.g.
   **"Ethereum (EVM/Solidity)"**. Do NOT use "QoreChain (CosmWasm +
   PQC)": per the FAQ that setting is for CosmWasm contracts and
   reports a "mismatch" on Solidity, which is not a finding.
   (Auto-detect is the dashboard default, but the FAQ's instruction
   for this track is an explicit EVM/Solidity setting; use the same
   setting for both stages so the reports are comparable.)
3. **Name:** the contract name (e.g. `PQGuard`).
4. **Contract Source Code:** paste the contract's full source. The
   auditor reviews only the pasted source — include the imports it
   depends on in the paste where the tool accepts them, and note in
   the mapping table below exactly what was pasted for each run.
5. **Run Security Audit** → confirm the "Confirm Security Audit"
   dialog.
6. Read the inline Security Report (Risk Level, Security Score,
   findings). Note: on EVM settings the quantum-readiness rating
   shows **"Not scored"** — per the FAQ this is expected (the rating
   is only produced by the CosmWasm setting today) and does not count
   against the project.
7. **Export PDF** and save it as
   `docs/audit/qcai-stage-1-<contract>-<YYYY-MM-DD>.pdf`.
8. Work through **every** Stage 1 finding: fix it (with a regression
   test), or document in the mapping table below why it is a false
   positive / needs no contract change. All three are valid per the
   FAQ; zero findings is not required.
9. **Stage 2:** after Step 8, run the same contract again in the
   **same** EVM/Solidity setting, export the PDF as
   `docs/audit/qcai-stage-2-<contract>-<YYYY-MM-DD>.pdf`.
   A lower Stage 2 score is not by itself a problem — the FAQ states
   the audit score is not fed into judging automatically; jurors read
   the reports together with these explanations.
10. Fill in the mapping table below, and confirm the pointing lines
    are present: one line in the README (present — see "Audit" note in
    the Status section) and one line in the fest project page's
    "How it's made" field (drafted in docs/PITCH.md).

## Post-quantum design (the explanation the FAQ asks EVM projects to give)

Where `pqcVerify` / `pqcKeyStatus` are called, what each call protects,
and which tests cover it:

- All production PQC calls go through
  `contracts/src/pqc/QoreChainPQCAdapter.sol`, which forwards to the
  real diana precompiles — `pqcVerify` at `0x…0A01` and `pqcKeyStatus`
  at `0x…0A02` (ABIs taken from the installed `@qorechain/evm`
  0.14.0 `IQORE_PQC_ABI`, recorded in docs/VERIFICATION.md). The
  adapter enforces ML-DSA-87 sizes (pubkey 2592 bytes, signature
  4595 bytes) and **reverts on empty or short precompile returns** —
  authorisation fails closed (attack A8 defence).
- `contracts/src/fixkit/PQGuard.sol` is the authorisation base. On
  every privileged call it (1) reads the signer's *currently
  registered* key via `pqcKeyStatus` — the key is never stored in the
  contract, so an on-chain key rotation takes effect immediately and
  stale-key signatures stop working (A7 defence); (2) verifies the
  ML-DSA-87 signature via `pqcVerify` over a digest binding the domain
  separator, chain ID, contract address, signer, operation class,
  per-(signer, operation) nonce, deadline and payload — the nonce
  makes each signature single-use and the op class keeps signatures
  for one operation useless for another (A6 defence).
  - One correction to a common assumption, verified against the
    installed SDK: the EVM `pqcKeyStatus` precompile returns
    `(registered, algorithmId, pubkey)` — it does **not** expose a
    proof-of-possession flag. Proof of possession is enforced by the
    chain at key-registration time (and is visible off-chain via the
    REST key query's `possessionProven`). PQGuard therefore claims
    the on-chain checks it actually performs, no more.
- What each protected operation is:
  - `PQVault` — withdraw, queue/execute withdrawal, owner rotation,
    guardian rotation, freeze, unfreeze: all PQ-signed; nothing
    value-moving or authority-changing is authorised by `msg.sender`.
  - `VerdictRegistry` — `attest` (operator PQ signature over run ID,
    target, report hash) and, after the self-attack fix,
    `recordRun` (operator account **and** operator PQ signature over
    the full record payload, op class `RECORD_RUN`).
- Tests covering this (local, against MockPQC — they validate the
  authorisation logic, not ML-DSA cryptography):
  - `contracts/test/PQGuard.t.sol` (14 tests: replay, stale key after
    rotation, revoked key, guardian freeze, adapter fail-closed, …).
  - `contracts/test/VerdictRegistry.t.sol` (9 tests, including the
    self-attack regression tests
    `test_RecordRunRejectsClassicalOnlyForgery`,
    `test_RecordRunSignatureCannotBeReplayed`,
    `test_RecordRunFailsClosedWithDeadPQC`).
  - The live end-to-end evidence is QoreGauntlet's own attack engine
    run against these contracts — see "Self-attack" in
    docs/VERIFICATION.md.

## Stage 1 findings → responses (to be completed when the runs exist)

| # | Contract | QCAI finding (severity) | Response: fixed (test name) / regression test / false positive (why) |
| --- | --- | --- | --- |
| — | — | *No QCAI run has been performed yet — this table is intentionally empty.* | — |

Stage 1 reports: *none yet — `docs/audit/` will hold
`qcai-stage-1-<contract>-<date>.pdf` files.*
Stage 2 reports: *none yet — `qcai-stage-2-<contract>-<date>.pdf`,
same audit setting as Stage 1.*

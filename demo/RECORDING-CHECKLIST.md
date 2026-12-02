# QoreGauntlet demo — recording session checklist

Session goal: one 2:52 screen recording + voiceover per
`demo/DEMO-SCRIPT.md` v2 and `demo/SHOT-LIST.md`, exported as a
1080p MP4, ready to upload and link on the fest project page
before the freeze — **2 December 2026, 23:59 UTC**.

## Fest requirement (as documented in repo + checklist)

- A demo video of **≤ 3 minutes** is required: the project page
  (build.qorechain.io/p/qoregauntlet) requires a video for its
  final checks (`~/workspace/qoregauntlet.checklist.md`, "Demo
  video ≤3 min — site requires a video for final checks").
- The video is attached to the project page as a **video link**,
  so it must be hosted somewhere linkable (YouTube is the
  standard route) and the URL pasted into the page before the
  freeze. Nothing in the documented rules requires a specific
  host.
- This production package does **not** upload anything. The
  upload step needs the user (see "Needs from the user").

## Pipeline

- **Capture:** screen recording of the live site
  (https://qoregauntlet.vercel.app) in a browser session,
  1920×1080, following `demo/SHOT-LIST.md`. No local servers
  needed — the hosted web + API serve the seeded real runs:
  the attested diana campaign (the home verdict board) and
  the local Anvil campaigns, all 13 runs under the IDs in
  `demo/SHOT-LIST.md`.
- **Voiceover:** presenter recording, one take per beat, timed
  to the script's beat boundaries (record beats separately;
  assemble to picture, not the other way round).
- **Assembly/export:** the workspace video-production setup
  (`~/workspace/video-production/` — ffmpeg toolchain,
  motion/remotion/hyperframes skills, prior build scripts from
  earlier productions, including the 114-second Gauntlet demo
  rendered with this setup). Export: MP4, 1080p, ≤ 2:55.
- **Readiness:** tooling present and previously proven on this
  class of video; script, shot list and this checklist are the
  last prep artefacts. The recording itself has not started.

## Before the session (pre-flight, ~10 min)

Browser state:

- [ ] Clean browser window, 1920×1080, zoom 100%, bookmarks bar
      hidden, no extensions' icons in frame.
- [ ] Open https://qoregauntlet.vercel.app, set the theme to
      **light** via the rail toggle (persists as `qg-theme`);
      confirm the paper theme survives a reload.
- [ ] Pre-open tabs in shot order (home; VV local report;
      VV diana report; registry local report; registry diana
      report pre-scrolled to its attestation block; fix-kit;
      HV corrected report; home again pre-scrolled to the
      guarantee plate).
- [ ] Verify each live page renders its expected content
      (the hosted API is a serving deployment of the seeded
      store — if a page shows the "API is not reachable"
      empty state, reload once; if it persists, fall back
      to local, below):
  - [ ] Home: verdict board is the **diana** campaign —
        F (VulnerableVault, 0.8/1.2 QOR) and A/A/A at 0;
        guarantee plate text present; rail block height
        ticking.
  - [ ] VV diana report `0054e0ed…`: tag "qorechain-diana
        testnet", grade F, 1.2 QOR at risk, 0.8 QOR moved,
        A7/A9/A10 REFUSED in the log; attestation block
        with registry `0x17a51c21…` and record/attest tx
        links to explore.qore.network.
  - [ ] VV local report `89259471…`: grade F, 12 ETH at
        risk, 8 ETH moved, attack log + findings (with
        scan-basis note and Runtime outcome blocks) render;
        "Local record — no testnet attestation" footer.
  - [ ] Registry local report `51f188ba…`: grade A,
        0 moved, both controls SUCCEEDED, "The scanner
        raised no findings against this target."
  - [ ] Registry diana report `3b7aa9b0…`: attestation
        block — registry run ID `0x43c35f36…`, report hash
        `0x5567e4cf…` as recorded on-chain.
  - [ ] HV report `4eaf3f99…` (corrected scan — **not**
        the superseded `f1b96c1f…`): grade A, 0 of 10 ETH
        moved, control paid exactly once, "The scanner
        raised no findings against this target."
  - [ ] Fix-kit: PQGuard + adapter code plates render the
        bundled shipped sources (no "source unavailable");
        "Finding — the 4,595-byte lesson" box present.
- [ ] Fallback (only if the hosted stack misbehaves): run
      the platform locally — API `cd apps/api && npm run
      seed && npm start` (port 4020), web `cd apps/web &&
      npm start` (port 3020) — and record against
      `http://localhost:3020`. The local store is the same
      seeded store: all 13 runs, diana included, under the
      same run IDs.

Terminal state (shot 6a):

- [ ] Terminal in the repo root, font ≥ 16px, window sized so
      command output fits without scrolling.
- [ ] Foundry on PATH (`forge`, `cast`). Warm both commands
      once before the take so compile caches and the RPC path
      are hot; the recorded take still runs them live.
- [ ] Command 1: `cd contracts && forge test`
      Expected tail: `Ran 4 test suites in …: 33 tests passed,
      0 failed, 0 skipped (33 total tests)`
- [ ] Command 2:
      `cast call 0x17a51c21d4d70fe6ad6cf9904bf6e7acc608dfbd "latestGrade(address)(uint8,bytes32,bool)" 0xe17c29248b4380b76ed54c3e6f7f5cb83bfcf8bb --rpc-url https://evm-testnet.qore.host`
      Expected output (three lines): `5` —
      `0x5355eeed913e95918f0752b87ce9d57eead2f55ff69c205ca5ec2c43ce476692` —
      `true`. (Grade code 5 = F, attested. No wallet or keys
      involved — a read-only call.)

Voiceover:

- [ ] Quiet room, one recording per beat (6 files), each
      checked against its beat length in the script
      (23/45/24/26/34/20 s). Re-take any beat >2 s over.
- [ ] British-English, measured delivery per design voice:
      the journal reports measurements; no hype words.

## During the session

- [ ] Record shots in SHOT-LIST order; load each report page
      fresh ~1 s before its narration beat so the Strip
      animation plays on camera.
- [ ] Keep the environment tag in frame for every report
      shot — LOCAL ANVIL on the local reports, "qorechain-
      diana testnet" on the diana reports (shots 3, 4b).
- [ ] Slate each take (beat number) verbally before "action"
      for the edit.

## After the session

- [ ] Assemble to the script's timings; total ≤ 2:55
      (target 2:52). Export MP4 1080p to
      `~/workspace/qoregauntlet/demo/` (final filename
      `qoregauntlet-demo.mp4`).
- [ ] Watch the export once end-to-end: numbers legible at
      1080p, environment tags visible (LOCAL ANVIL /
      diana testnet), no browser chrome, no notifications
      in frame.

## Needs from the user (upload step — not part of recording)

- [ ] **YouTube (Google) account sign-in by the user** to
      upload the MP4 (unlisted is fine) and get the shareable
      link. Muse cannot sign in as the user.
- [ ] The link is then pasted into the project page's video
      field at build.qorechain.io/p/qoregauntlet — a page edit
      that, like all submission steps, waits for the user's
      go-ahead under the standing review gate.
- [ ] Note the page also still needs the repo made Public
      (user's passkey step) for judges to follow the video's
      verify-it-yourself path — tracked separately in the fest
      checklist, not a video blocker.

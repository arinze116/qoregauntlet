# @qoregauntlet/web — QoreGauntlet web platform

Next.js front end for QoreGauntlet, built to the repo-root `design.md`
(v3 contract security console: invariant, measured results, and attestation).

## Scaffold provenance (read this first)

This app was scaffolded with the official QoreChain scaffolder, run in
this environment on 1 December 2026:

```sh
cd apps
npx -y create-qorechain-dapp@0.14.0 web --template fullstack-web --network testnet --package-manager npm --yes
```

The scaffolder installs and runs correctly here — but its
`fullstack-web` template is a **Vite + React SPA, not a Next.js app**
(generated tree: `index.html`, `vite.config.ts`, `src/App.tsx`,
`src/main.tsx`). SPEC §11 requires server-rendered routes
(`/runs/:id`, `/targets/:id`, …), so the generated app was converted to
Next.js in place:

- Removed: `vite.config.ts`, `index.html`, `src/main.tsx`,
  `src/vite-env.d.ts`, the Vite `tsconfig.json`.
- Kept and carried over: the `@qorechain/sdk` dependency (0.14.0) and the
  scaffold's client wiring — `createClient({ network: "testnet",
  endpoints })` — now in `src/lib/qorechain.ts`, used server-side by the
  `/api/chain` route (diana chain ID + latest block on the home page).
  Server-side use also removes the browser-CORS proxy the scaffold's
  `vite.config.ts` needed.
- Added: Next.js 14 app router under `app/`, components under
  `src/components/`.

The original scaffold README is preserved in git history (the commit
that added the scaffold output).

## Run

The web app reads from the API (apps/api). With the API running on
port 4020 (default; override with `QG_API_URL`):

```sh
npm run dev    # http://localhost:3020
npm run build  # production build
npm start      # serve the production build on port 3020
```

Pages (SPEC §11): `/`, `/targets/new`, `/targets/:id`, `/runs/:id`
(campaign report), `/leaderboard`, `/fix-kit`, `/methodology`, plus
`/api/chain` (diana status via @qorechain/sdk).

Regenerate the Fix Kit source bundle from the repository root with
`node apps/web/scripts/sync-contracts.mjs` after editing the Solidity sources.

import { createClient } from "@qorechain/sdk";

/**
 * Carried over from the create-qorechain-dapp fullstack-web scaffold
 * (src/App.tsx in the generated app): one @qorechain/sdk client for the
 * testnet, created once. In the scaffold it ran in the browser against a
 * proxied REST endpoint; here it runs server-side in the /api/chain
 * route, which is the same wiring without the browser CORS constraint
 * the scaffold's vite.config.ts worked around.
 */
export const DIANA_REST = process.env.QORE_REST_URL ?? "https://api-testnet.qore.host";
export const DIANA_EVM_RPC = process.env.QORE_EVM_RPC_URL ?? "https://evm-testnet.qore.host";

export function qoreClient() {
  return createClient({
    network: "testnet",
    endpoints: { rest: DIANA_REST, evmRpc: DIANA_EVM_RPC },
  });
}

/** Exact value formatting (design.md §2): never round silently. */

/** QoreChain block explorer (docs.qorechain.io, Networks appendix):
 *  one explorer for both networks, defaulting to Mainnet — every hash
 *  and address this product links lives on diana (testnet), so links
 *  deep-link the Testnet view with ?network=testnet (verified against
 *  the explorer's own "Open it on Testnet" button, 2026-12-02);
 *  without it the explorer reports the hash "not found on Mainnet".
 *  URL shapes follow the SDK's explorerTxUrl / explorerAddressUrl. */
export const EXPLORER_BASE = "https://explore.qore.network";
export const explorerTx = (hash: string) => `${EXPLORER_BASE}/tx/${hash}?network=testnet`;
/** The explorer's native transaction form: it indexes transactions by
 *  their chain (Cosmos) hash and prints that hash at the top of its
 *  transaction page, so this is the link whose destination shows the
 *  exact string beside it. */
export const explorerTxNative = (hash: string) => `${EXPLORER_BASE}/tx/${hash}?network=testnet`;
export const explorerAddress = (address: string) => `${EXPLORER_BASE}/address/${address}?network=testnet`;

export function targetDisplayName(name: string): string {
  return name.replace(/ \((?:reference target|QoreGauntlet's own contract)\)$/, "").replace(/ — Fix Kit$/, "");
}

export function environmentName(environment: string | undefined): string {
  if (environment === "DIANA_TESTNET") return "Diana testnet";
  if (environment === "LOCAL_ANVIL") return "Local Anvil";
  return "Unknown environment";
}

/** The currency unit a figure is denominated in follows its environment:
 *  QOR on qorechain-diana, ETH on local Anvil. A figure is never rendered
 *  without its unit, and never with the other environment's unit. */
export function unitForEnv(environment: string | undefined): string {
  return environment === "DIANA_TESTNET" ? "QOR" : "ETH";
}

/** wei integer string -> exact decimal string with unit (trailing zeros trimmed, integer part always shown). */
export function weiToEth(wei: string | undefined, unit = "ETH"): string {
  if (wei === undefined) return "—";
  const v = BigInt(wei);
  const sign = v < 0n ? "-" : "";
  const abs = v < 0n ? -v : v;
  const whole = abs / 10n ** 18n;
  const frac = (abs % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return `${sign}${whole}${frac ? `.${frac}` : ""} ${unit}`;
}

export function truncMiddle(value: string, head = 10, tail = 8): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function fmtDate(iso: string | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

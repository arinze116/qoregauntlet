/** Exact value formatting (design.md §2): never round silently. */

/** wei integer string -> exact ETH decimal string (trailing zeros trimmed, integer part always shown). */
export function weiToEth(wei: string | undefined): string {
  if (wei === undefined) return "—";
  const v = BigInt(wei);
  const sign = v < 0n ? "-" : "";
  const abs = v < 0n ? -v : v;
  const whole = abs / 10n ** 18n;
  const frac = (abs % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return `${sign}${whole}${frac ? `.${frac}` : ""} ETH`;
}

export function truncMiddle(value: string, head = 10, tail = 8): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function fmtDate(iso: string | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

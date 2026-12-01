import { createHash } from "node:crypto";

/**
 * Canonical JSON serialisation (sorted object keys, recursively) and the
 * SHA-256 report hash (design.md §9). The same canonical form is what a
 * future Verdict Registry record would commit to on-chain, so the web
 * manifest block, the API and the registry agree byte-for-byte.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(",")}}`;
}

export function reportHash(report: unknown): string {
  return createHash("sha256").update(canonicalStringify(report), "utf8").digest("hex");
}

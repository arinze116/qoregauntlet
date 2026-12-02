import { NextResponse } from "next/server";
import { getLatestBlock, getNetwork } from "@qorechain/sdk";
import { qoreClient } from "@/lib/qorechain";

export const dynamic = "force-dynamic";
// Without this, Next's fetch Data Cache serves the SDK's first REST
// read for the life of the instance — the rail's height froze at its
// first-paint value (11098152 in production) while the chain advanced
// past it. force-no-store makes every poll a real read; the rail
// renders the read's timestamp beside the height as the proof.
export const fetchCache = "force-no-store";

/** Diana testnet status read through @qorechain/sdk (scaffold wiring).
 *  Never cached: the rail polls this for the chain's current height. */
export async function GET() {
  const headers = { "cache-control": "no-store, max-age=0" };
  try {
    const client = qoreClient();
    const latest = await getLatestBlock(client.rest);
    const height = latest?.block?.header?.height ?? "unknown";
    const chainId = getNetwork("testnet").chainId;
    return NextResponse.json({ chainId, height }, { headers });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "chain read failed" }, { headers });
  }
}

import { NextResponse } from "next/server";
import { getLatestBlock, getNetwork } from "@qorechain/sdk";
import { qoreClient } from "@/lib/qorechain";

export const dynamic = "force-dynamic";

/** Diana testnet status read through @qorechain/sdk (scaffold wiring). */
export async function GET() {
  try {
    const client = qoreClient();
    const latest = await getLatestBlock(client.rest);
    const height = latest?.block?.header?.height ?? "unknown";
    const chainId = getNetwork("testnet").chainId;
    return NextResponse.json({ chainId, height });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "chain read failed" });
  }
}

import { NextResponse } from "next/server";
import { getLatestBlock, getNetwork } from "@qorechain/sdk";
import { qoreClient } from "@/lib/qorechain";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET() {
  const headers = { "cache-control": "no-store, max-age=0" };
  try {
    const client = qoreClient();
    const latest = await getLatestBlock(client.rest);
    const height = latest?.block?.header?.height;
    if (!height || !/^\d+$/.test(height)) return NextResponse.json({ error: "Chain height unavailable" }, { headers });
    const chainId = getNetwork("testnet").chainId;
    return NextResponse.json({ chainId, height, readAt: new Date().toISOString() }, { headers });
  } catch {
    return NextResponse.json({ error: "Chain read failed" }, { headers });
  }
}

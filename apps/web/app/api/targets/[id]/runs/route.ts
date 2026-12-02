import { NextResponse } from "next/server";
import { API_BASE } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Same-origin proxy for campaign creation — see app/api/targets/route.ts
 * for why the browser never talks to the API directly.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.text();
  try {
    const res = await fetch(`${API_BASE}/api/v1/targets/${params.id}/runs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body || "{}",
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({ error: `API returned ${res.status}` }));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json(
      { error: "api-unreachable", detail: "The campaign API could not be reached from this hosted site." },
      { status: 502 },
    );
  }
}

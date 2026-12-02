import { NextResponse } from "next/server";
import { API_BASE } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Same-origin proxy for target registration. The browser must never call
 * the API cross-origin directly: QG_API_URL is a server-side variable, so
 * a browser-side fetch resolved to a localhost default and died with a
 * bare "Failed to fetch". Here the server forwards the request and an
 * unreachable API becomes a structured 502 the form can explain.
 */
export async function POST(req: Request) {
  const body = await req.text();
  try {
    const res = await fetch(`${API_BASE}/api/v1/targets`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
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

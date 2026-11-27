// Mints a short-lived Wispr Flow client JWT. WISPR_API_KEY never leaves the server.
// UNTESTED: written from the build prompt's summary of api-docs.wisprflow.ai; verify in the M0 spike.
import { NextResponse } from "next/server";
import { CONFIG } from "@/config";

const TOKEN_URL = "https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token";

export async function POST(req: Request) {
  const key = process.env.WISPR_API_KEY;
  if (!key) return NextResponse.json({ error: "wispr_not_configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as { client_id?: string };
  const client_id = (body.client_id ?? "supplyguard-demo").slice(0, 64);

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ client_id, duration_secs: CONFIG.wispr.tokenDurationSecs }),
    });
    if (!r.ok) return NextResponse.json({ error: "wispr_token_failed", status: r.status }, { status: 502 });
    const { access_token, expires_in } = (await r.json()) as { access_token: string; expires_in: number };
    return NextResponse.json({ access_token, expires_in });
  } catch {
    return NextResponse.json({ error: "wispr_unreachable" }, { status: 502 });
  }
}

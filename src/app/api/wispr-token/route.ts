// Mints a short-lived Wispr Flow client JWT. WISPR_API_KEY never leaves the server.
import { NextResponse } from "next/server";
import { CONFIG } from "@/config";

const TOKEN_URL = "https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token";

export function GET() {
  return NextResponse.json({ configured: Boolean(process.env.WISPR_API_KEY?.trim()) }, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  const key = process.env.WISPR_API_KEY?.trim();
  if (!key) return NextResponse.json({ error: "wispr_not_configured" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { client_id?: unknown } | null;
  const client_id = typeof body?.client_id === "string" ? body.client_id.slice(0, 64) : "vanigakural-demo";

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ client_id, duration_secs: CONFIG.wispr.tokenDurationSecs }),
    });
    if (!r.ok) return NextResponse.json({ error: "wispr_token_failed", status: r.status }, { status: 502 });
    const { access_token, expires_in } = (await r.json()) as { access_token: string; expires_in: number };
    if (!access_token || !Number.isFinite(expires_in) || expires_in <= 0) {
      return NextResponse.json({ error: "invalid_wispr_token" }, { status: 502 });
    }
    return NextResponse.json({ access_token, expires_in }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "wispr_unreachable" }, { status: 502 });
  }
}

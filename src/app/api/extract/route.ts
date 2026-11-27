// M3: Anthropic extraction with forced JSON + Zod validation. Stub until then; client falls back to the local extractor.
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "not_implemented" }, { status: 501 });
}

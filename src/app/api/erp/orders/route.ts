import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createErpOrdersAdapter } from "@/erp/adapter";
import { ErpError } from "@/erp/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (value: object, status = 200) => NextResponse.json(value, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function GET(request: Request) {
  const token = process.env.ERP_READ_TOKEN?.trim();
  if (!token) return json({ error: "erp_not_configured" }, 503);
  const authorization = Buffer.from(request.headers.get("Authorization") ?? "", "utf8");
  const expected = Buffer.from(`Bearer ${token}`, "utf8");
  if (authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    return json({ error: "unauthorized" }, 401);
  }

  const params = new URL(request.url).searchParams;
  const rawLimit = params.get("limit");
  const cursor = params.get("cursor");
  if ([...params.keys()].some((key) => !["limit", "cursor"].includes(key)) ||
    params.getAll("limit").length > 1 || params.getAll("cursor").length > 1 ||
    (rawLimit !== null && (!/^\d{1,3}$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 200)) ||
    (cursor !== null && (!cursor.length || cursor.length > 512))) {
    return json({ error: "invalid_query" }, 400);
  }

  try {
    const adapter = createErpOrdersAdapter();
    const result = await adapter.listOrders({ limit: rawLimit === null ? undefined : Number(rawLimit), cursor: cursor ?? undefined, signal: request.signal });
    return json({ ...result, fetchedAt: new Date().toISOString() });
  } catch (error) {
    return error instanceof ErpError ? json({ error: error.code }, error.status) : json({ error: "erp_unavailable" }, 502);
  }
}

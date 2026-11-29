import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/erp/orders/route";
import { RestErpOrdersAdapter, restSettings } from "./rest-orders";

const upstream = "https://example.invalid/sales?company=demo";
const token = "caller-test-token";
const request = (suffix = "", credential = token) => new Request(`http://localhost/api/erp/orders${suffix}`, {
  headers: { Authorization: `Bearer ${credential}` },
});

beforeEach(() => {
  vi.stubEnv("ERP_READ_TOKEN", token);
  vi.stubEnv("ERP_ORDERS_ADAPTER", "rest");
  vi.stubEnv("ERP_ORDERS_URL", upstream);
  vi.stubEnv("ERP_ORDERS_MAPPING", "");
  vi.stubEnv("ERP_ORDERS_AUTH_HEADER", "");
  vi.stubEnv("ERP_ORDERS_AUTH_VALUE", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("fetches on every authenticated read and returns only normalized fields", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ orders: [{ id: 5, status: "Open", internalNotes: "private", dueDate: "2026-12-05" }] }))
    .mockResolvedValueOnce(Response.json({ orders: [{ id: 5, status: "Shipped" }] }));
  vi.stubGlobal("fetch", fetch);
  const first = await GET(request());
  expect(first.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await first.json()).toEqual({
    orders: [{ id: "5", orderNumber: null, status: "Open", customerId: null, dueDate: "2026-12-05", updatedAt: null }],
    nextCursor: null, fetchedAt: expect.any(String),
  });
  expect(await (await GET(request())).json()).toMatchObject({ orders: [{ status: "Shipped" }] });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: "GET", cache: "no-store", redirect: "error" });
});

it("maps a nested vendor payload and sends pagination and credentials only to the configured URL", async () => {
  vi.stubEnv("ERP_ORDERS_AUTH_HEADER", "X-Api-Key");
  vi.stubEnv("ERP_ORDERS_AUTH_VALUE", "private-key");
  vi.stubEnv("ERP_ORDERS_MAPPING", JSON.stringify({
    rows: "payload.results",
    order: { id: "guid", orderNumber: "reference", customerId: "account.id", dueDate: "requested.date" },
    pagination: { cursorParam: "pageToken", nextCursor: "payload.nextToken" },
    limitParam: "pageSize",
  }));
  const fetch = vi.fn().mockResolvedValue(Response.json({
    payload: { results: [{ guid: "order-556", reference: 1845, account: { id: 29 }, requested: { date: "2026-12-01T23:00:00-05:00" } }], nextToken: "next+1" },
  }));
  vi.stubGlobal("fetch", fetch);
  const result = await GET(request("?limit=20&cursor=a%2Bb%26company%3Dwrong"));
  const url = fetch.mock.calls[0][0] as URL;
  expect(url.origin + url.pathname).toBe("https://example.invalid/sales");
  expect(url.searchParams.get("company")).toBe("demo");
  expect(url.searchParams.get("pageToken")).toBe("a+b&company=wrong");
  expect(url.searchParams.get("pageSize")).toBe("20");
  expect(fetch.mock.calls[0][1].headers.get("X-Api-Key")).toBe("private-key");
  expect(await result.json()).toMatchObject({
    orders: [{ id: "order-556", orderNumber: "1845", customerId: "29", dueDate: "2026-12-01" }], nextCursor: "next+1",
  });
});

it("rejects calls with bad authentication, user-selected URLs, unsupported cursors or absent configuration", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await GET(request("", "wrong"))).status).toBe(401);
  expect((await GET(request("?url=https://other.invalid"))).status).toBe(400);
  expect(await (await GET(request("?cursor=next"))).json()).toEqual({ error: "erp_unsupported_query" });
  vi.stubEnv("ERP_ORDERS_URL", "");
  expect((await GET(request())).status).toBe(503);
  expect(fetch).not.toHaveBeenCalled();
});

it("rejects invalid upstream data and withholds upstream diagnostic content", async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ orders: [{ id: 4, dueDate: "2026-02-30" }] }))
    .mockResolvedValueOnce(new Response("sensitive upstream details", { status: 403 }));
  vi.stubGlobal("fetch", fetch);
  const malformed = await GET(request());
  expect(malformed.status).toBe(502);
  expect(await malformed.json()).toEqual({ error: "erp_invalid_response" });
  expect(await (await GET(request())).json()).toEqual({ error: "erp_unavailable" });
});

it("supports a root array and rejects an oversized response", async () => {
  const settings = restSettings({ ERP_ORDERS_URL: upstream, ERP_ORDERS_MAPPING: '{"rows":"","order":{"id":"key"}}' });
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json([{ key: "ORD-1" }]))
    .mockResolvedValueOnce(new Response(" ".repeat(2 * 1024 * 1024 + 1)));
  const adapter = new RestErpOrdersAdapter(settings, fetch);
  const query = { signal: new AbortController().signal };
  expect(await adapter.listOrders(query)).toMatchObject({ orders: [{ id: "ORD-1" }], nextCursor: null });
  await expect(adapter.listOrders(query)).rejects.toMatchObject({ code: "erp_invalid_response" });
});

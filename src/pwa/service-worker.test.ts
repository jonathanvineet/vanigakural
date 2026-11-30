import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const code = readFileSync(new URL("./service-worker.js", import.meta.url), "utf8");
const origin = "https://supplyguard.example";
const chunk = "/_next/static/chunks/app.js";
const html = `<html><script src="${chunk}"></script></html>`;

function worker() {
  const listeners: Record<string, (event: Record<string, unknown>) => void> = {};
  const match = vi.fn(async (path: string) => path === "/" ? new Response(html) : undefined);
  const cache = { addAll: vi.fn(async () => {}), put: vi.fn(async () => {}), match };
  const caches = {
    open: vi.fn(async () => cache), delete: vi.fn(async () => true),
    keys: vi.fn(async () => ["unrelated", "supplyguard-pwa-oldest", "supplyguard-pwa-previous", "supplyguard-pwa-current"]),
  };
  const network = vi.fn(async () => new Response(html, { headers: { "content-type": "text/html" } }));
  const self = {
    SUPPLYGUARD_BUILD: { version: "current", assets: ["/", chunk, "/pwa/icon-192.png"] },
    location: { origin },
    skipWaiting: vi.fn(async () => {}),
    addEventListener: (type: string, handler: typeof listeners[string]) => { listeners[type] = handler; },
  };
  const clients = { claim: vi.fn(async () => {}) };
  function WorkerRequest(path: string, options: RequestInit) { return new Request(origin + path, options); }
  runInNewContext(code, { self, caches, clients, fetch: network, Request: WorkerRequest, Response, URL });
  return { listeners, self, clients, network, caches, cache };
}

it("prepares the public shell and versioned assets before activation", async () => {
  const { listeners, cache, network } = worker();
  const waitUntil = vi.fn();
  listeners.install({ waitUntil });
  await waitUntil.mock.calls[0][0];
  expect(network).toHaveBeenCalledWith("/", { cache: "reload", credentials: "omit", redirect: "error" });
  expect(cache.addAll.mock.calls[0]).toHaveLength(1);
  expect(cache.put).toHaveBeenCalledWith("/", expect.any(Response));
});

it.each([
  ["text/html", "private, no-store", html],
  ["text/html", "", '<script src="/_next/static/chunks/wrong-build.js"></script>'],
  ["application/json", "", "{}"],
])("fails closed for private or incompatible shell content", async (type, control, body) => {
  const { listeners, cache, network } = worker();
  network.mockResolvedValueOnce(new Response(body, { headers: { "Content-Type": type, "Cache-Control": control } }));
  const waitUntil = vi.fn();
  listeners.install({ waitUntil });
  await expect(waitUntil.mock.calls[0][0]).rejects.toThrow();
  expect(cache.put).not.toHaveBeenCalled();
});

it("opens the dashboard offline and bypasses ERP, voice, mutations and server component responses", async () => {
  const { listeners, network } = worker();
  const respondWith = vi.fn();
  const event = (url: string, options = {}) => ({ request: {
    url: origin + url, method: "GET", mode: "cors", headers: new Headers(), ...options,
  }, respondWith });
  listeners.fetch(event("/", { mode: "navigate" }));
  await expect((await respondWith.mock.calls[0][0]).text()).resolves.toBe(html);
  respondWith.mockClear();
  for (const path of ["/api/erp/orders", "/api/wispr-token", "/api/extract", "/dev"]) listeners.fetch(event(path));
  listeners.fetch(event("/", { method: "POST" }));
  listeners.fetch(event("/", { headers: new Headers({ RSC: "1" }) }));
  listeners.fetch(event("/", { mode: "navigate", headers: new Headers({ Authorization: "Bearer example" }) }));
  expect(respondWith).not.toHaveBeenCalled();
  expect(network).not.toHaveBeenCalled();
});

it("waits for an update request and keeps the preceding cache for another open tab", async () => {
  const { listeners, caches, self, clients } = worker();
  const waitUntil = vi.fn();
  listeners.message({ data: "unrelated", waitUntil });
  expect(self.skipWaiting).not.toHaveBeenCalled();
  listeners.message({ data: "ACTIVATE_UPDATE", waitUntil });
  await waitUntil.mock.calls[0][0];
  expect(self.skipWaiting).toHaveBeenCalledOnce();
  listeners.activate({ waitUntil });
  await waitUntil.mock.calls[1][0];
  expect(caches.delete).toHaveBeenCalledExactlyOnceWith("supplyguard-pwa-oldest");
  expect(clients.claim).toHaveBeenCalledOnce();
});

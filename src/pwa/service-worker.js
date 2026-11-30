/* global caches, clients, self */
const PREFIX = "supplyguard-pwa-";
const { version, assets, shells = ["/"] } = self.SUPPLYGUARD_BUILD;
const CACHE = PREFIX + version;
const allowed = new Set(assets);

async function downloadShell(path) {
  const response = await fetch(path, { cache: "reload", credentials: "omit", redirect: "error" });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html") ||
      /\b(?:private|no-store)\b/i.test(response.headers.get("cache-control") ?? "")) {
    throw new Error("Only the public dashboard shell can be cached.");
  }
  const html = await response.clone().text();
  const links = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?]+)(?:\?[^"]*)?"/g)];
  if (!links.length || links.some(([, path]) => !allowed.has(path))) {
    throw new Error("The dashboard and offline asset list belong to different builds.");
  }
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    try {
      const pages = await Promise.all(shells.map(downloadShell));
      const cache = await caches.open(CACHE);
      await cache.addAll(assets.filter((path) => !shells.includes(path)).map((path) =>
        new Request(path, { cache: "reload", credentials: "omit", redirect: "error" })));
      await Promise.all(shells.map((path, index) => cache.put(path, pages[index])));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Keep one previous version for pages still open in another tab.
    const prior = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
    await Promise.all(prior.slice(0, -1).map((key) => caches.delete(key)));
    await clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "ACTIVATE_UPDATE") event.waitUntil(self.skipWaiting());
});

async function appResponse(request, pathname) {
  const cache = await caches.open(CACHE);
  const response = await cache.match(pathname);
  if (response) return response;
  if (pathname.startsWith("/_next/static/")) {
    const prior = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
    for (const key of prior.reverse()) {
      const previous = await (await caches.open(key)).match(pathname);
      if (previous) return previous;
    }
  }
  try { return await fetch(request); }
  catch (error) {
    if (!shells.includes(pathname)) throw error;
    return new Response("Open Vanigakural online once to prepare offline access.", {
      status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization") || request.headers.has("rsc")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const dashboard = shells.includes(url.pathname) && !url.search && request.mode === "navigate";
  const versionedAsset = url.pathname.startsWith("/_next/static/");
  const appAsset = !shells.includes(url.pathname) && allowed.has(url.pathname) && !url.search;
  // No runtime cache writes. APIs, RSC, other documents and third-party requests go to the network.
  if (dashboard || versionedAsset || appAsset) event.respondWith(appResponse(request, url.pathname));
});

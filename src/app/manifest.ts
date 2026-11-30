import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SUPPLYGUARD",
    short_name: "SupplyGuard",
    description: "Log factory updates and see which orders are at risk.",
    lang: "en-IN",
    start_url: "/desk",
    scope: "/",
    display: "standalone",
    theme_color: "#ffffeb",
    background_color: "#ffffeb",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

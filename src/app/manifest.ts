import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SUPPLYGUARD",
    short_name: "SupplyGuard",
    description: "Log factory updates and see which orders are at risk.",
    lang: "en-IN",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#153d38",
    background_color: "#f4f7f5",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

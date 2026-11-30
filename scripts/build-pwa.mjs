import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { relative, resolve, sep } from "node:path";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);
const icons = [180, 192, 512].map((size) => ({ size, path: `pwa/icon-${size}.png` }));

async function generateIcons() {
  // Use the image library installed with Next's image support.
  const nextRequire = createRequire(import.meta.resolve("next/package.json"));
  const sharp = nextRequire("sharp");
  const source = await readFile(file("public/pwa/icon.svg"));
  await Promise.all(icons.map(({ size, path }) =>
    sharp(source).resize(size, size).png().toFile(fileURL(`public/${path}`))));
}

function fileURL(path) {
  return fileURLToPath(file(path));
}

async function generateWorker() {
  const buildId = (await readFile(file(".next/BUILD_ID"), "utf8")).trim();
  const entries = await readdir(file(".next/static/"), { recursive: true, withFileTypes: true });
  const staticRoot = fileURL(".next/static/");
  const staticFiles = entries.filter((entry) => entry.isFile() && /\.(?:js|css|woff2?|png|svg|jpe?g|webp|avif|gif|ico)$/i.test(entry.name))
    .map((entry) => "/_next/static/" + relative(staticRoot, resolve(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
  if (!staticFiles.some((path) => path.endsWith(".js")) || !staticFiles.some((path) => path.endsWith(".css"))) {
    throw new Error("The production dashboard assets are missing.");
  }
  const dashboardAssets = [
    "/dashboard-flower.webp",
    "/production-hall.webp",
    "/landing/desk-at-risk.webp",
    "/fonts/dm-serif-text-400-latin.woff2",
    "/fonts/dm-serif-text-400-latin-ext.woff2",
  ];
  const shells = ["/", "/desk", "/field"];
  const assets = [...shells, "/manifest.webmanifest", "/field/manifest.webmanifest", "/favicon.ico", ...dashboardAssets,
    ...icons.map(({ path }) => "/" + path), ...staticFiles];
  const worker = await readFile(file("src/pwa/service-worker.js"), "utf8");
  const version = createHash("sha256").update(buildId).update(worker).digest("hex").slice(0, 20);
  await writeFile(file("public/sw.js"), `self.SUPPLYGUARD_BUILD = ${JSON.stringify({ version, assets, shells })};\n${worker}`);
  console.log(`PWA: prepared ${assets.length} offline assets for ${version}`);
}

if (process.argv[2] === "icons") await generateIcons();
else if (process.argv[2] === "worker") await generateWorker();
else throw new Error("Use build-pwa.mjs icons or build-pwa.mjs worker.");

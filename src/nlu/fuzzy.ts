// Jaro-Winkler fuzzy matching of spoken names against the catalog.
import { CONFIG } from "@/config";

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = new Array(a.length).fill(false), bm = new Array(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - range); j < Math.min(b.length, i + range + 1); j++) {
      if (!bm[j] && a[i] === b[j]) { am[i] = bm[j] = true; matches++; break; }
    }
  }
  if (!matches) return 0;
  let t = 0, k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!am[i]) continue;
    while (!bm[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
  let p = 0;
  while (p < 4 && a[p] === b[p]) p++;
  return jaro + p * 0.1 * (1 - jaro);
}

export interface CatalogEntry<T extends string> { id: T; names: string[] }
export interface FuzzyHit<T extends string> { id: T; score: number; heard: string; matched: string }

/** Best match of any 1–3 token window of `tokens` against catalog names. */
export function bestMatch<T extends string>(tokens: string[], catalog: CatalogEntry<T>[], minScore = 0.7): FuzzyHit<T> | null {
  let best: FuzzyHit<T> | null = null;
  for (const entry of catalog) {
    for (const name of entry.names) {
      const n = name.toLowerCase();
      const len = n.split(" ").length;
      for (let i = 0; i + len <= tokens.length; i++) {
        const heard = tokens.slice(i, i + len).join(" ");
        const score = jaroWinkler(heard, n);
        if (score >= minScore && (!best || score > best.score || (score === best.score && n.length > best.matched.length))) {
          best = { id: entry.id, score, heard, matched: n };
        }
      }
    }
  }
  return best;
}

export const isConfident = (score: number) => score >= CONFIG.fuzzyMatchThreshold;

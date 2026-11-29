// Split a reply into utterances of at most `maxWords` words, breaking at sentence ends where possible.
// Each chunk is spoken separately so no single utterance runs past the ~15 s cap; the full text stays on screen.
import { CONFIG } from "@/config";

export function speechChunks(text: string, maxWords: number = CONFIG.ttsMaxWords): string[] {
  const sentences = text.trim().match(/[^.!?।]+[.!?।]*/gu)?.map((s) => s.trim()).filter(Boolean) ?? [];
  const chunks: string[] = [];
  let current: string[] = [];
  const flush = () => { if (current.length) chunks.push(current.join(" ")); current = []; };
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length > maxWords) {
      flush();
      for (let i = 0; i < words.length; i += maxWords) chunks.push(words.slice(i, i + maxWords).join(" "));
      continue;
    }
    if (current.join(" ").split(/\s+/).filter(Boolean).length + words.length > maxWords) flush();
    current.push(sentence);
  }
  flush();
  return chunks;
}

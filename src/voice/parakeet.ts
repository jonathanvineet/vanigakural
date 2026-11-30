import type { RecognitionSettings } from "./languages";

export async function parakeetAvailable(language: RecognitionSettings, signal: AbortSignal) {
  // Auto continues to allow code-switching even when a speaker's usual language is English.
  if (language.mode !== "en") return false;
  try {
    const response = await fetch("/api/parakeet", { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(1200)]) });
    return response.ok && (await response.json()).configured === true;
  } catch {
    return false;
  }
}

export async function transcribeParakeet(audio: string, signal: AbortSignal) {
  const started = performance.now();
  const wav = Uint8Array.from(atob(audio), (character) => character.charCodeAt(0));
  const response = await fetch("/api/parakeet", {
    method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav, signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Parakeet could not transcribe the recording.");
  if (typeof result.text !== "string" || !result.text.trim()) throw new Error("No speech was detected.");
  return { text: result.text.trim(), meta: { engine: "parakeet" as const, latency_ms: Math.round(performance.now() - started) } };
}

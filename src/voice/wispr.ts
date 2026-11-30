import { CONFIG } from "@/config";
import { DICTIONARY_CONTEXT } from "@/nlu/catalog";
import { recognitionMode, type InputLanguage, type RecognitionSettings } from "./languages";

const API = "https://platform-api.wisprflow.ai/api/v1/dash";
let cached: { value: string; expires: number } | null = null;
let clientId: string | undefined;
let lastWarm = 0;

/** Wispr docs: GET warmup_dash (no auth, no body) when a dictation starts; repeat after ~60 s idle. Best effort. */
export function warmUpWispr(now = Date.now()) {
  if (now - lastWarm < 60_000) return;
  lastWarm = now;
  void fetch(`${API}/warmup_dash`, { method: "GET", signal: AbortSignal.timeout(3000) }).catch(() => {});
}

async function token(signal: AbortSignal) {
  if (cached && cached.expires > Date.now() + CONFIG.wispr.refreshBeforeExpirySecs * 1000) return cached.value;
  clientId ??= crypto.randomUUID();
  const response = await fetch("/api/wispr-token", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId }), signal,
  });
  if (response.status === 503) throw new Error("Wispr Flow key is not set.");
  if (!response.ok) throw new Error("Wispr Flow could not start.");
  const { access_token, expires_in } = await response.json();
  if (typeof access_token !== "string" || typeof expires_in !== "number") throw new Error("Invalid Wispr token.");
  cached = { value: access_token, expires: Date.now() + expires_in * 1000 };
  return cached.value;
}

const FAILURES: Record<number, string> = {
  400: "Wispr Flow received no usable audio.",
  413: "The recording is too long for Wispr Flow. Keep updates short.",
};

export async function transcribeWispr(audio: string, signal: AbortSignal, language: InputLanguage | RecognitionSettings = "en",
  dictionary = DICTIONARY_CONTEXT) {
  const mode = recognitionMode(typeof language === "string" ? { mode: language } : language);
  const started = performance.now();
  const send = async () => fetch(`${API}/client_api`, {
    method: "POST", signal,
    headers: { Authorization: `Bearer ${await token(signal)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      audio, language: mode.hints,
      context: { app: { name: "Vanigakural", type: "ai" }, dictionary_context: dictionary },
    }),
  });
  let response = await send();
  if (response.status === 401) {
    cached = null; // expired/invalid JWT: refresh once
    response = await send();
  } else if (response.status >= 500) {
    response = await send(); // transient server error: retry once
  }
  if (!response.ok) throw new Error(FAILURES[response.status] ?? "Wispr Flow could not transcribe this recording.");
  const result = await response.json();
  if (typeof result.text !== "string" || !result.text.trim()) throw new Error("No speech was detected.");
  return {
    text: result.text,
    meta: {
      engine: "wispr" as const,
      wispr_id: typeof result.id === "string" ? result.id : null,
      detected_language: typeof result.detected_language === "string" ? result.detected_language : null,
      latency_ms: Math.round(performance.now() - started),
    },
  };
}

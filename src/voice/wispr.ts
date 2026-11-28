import { CONFIG } from "@/config";
import { DICTIONARY_CONTEXT } from "@/nlu/catalog";
import { recognitionMode, type InputLanguage, type RecognitionSettings } from "./languages";

let cached: { value: string; expires: number } | null = null;
let clientId: string | undefined;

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

export async function transcribeWispr(audio: string, signal: AbortSignal, language: InputLanguage | RecognitionSettings = "en",
  dictionary = DICTIONARY_CONTEXT) {
  const mode = recognitionMode(typeof language === "string" ? { mode: language } : language);
  const started = performance.now();
  const send = async () => fetch("https://platform-api.wisprflow.ai/api/v1/dash/client_api", {
    method: "POST", signal,
    headers: { Authorization: `Bearer ${await token(signal)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      audio, language: mode.hints,
      context: { app: { name: "SUPPLYGUARD", type: "ai" }, dictionary_context: dictionary },
    }),
  });
  let response = await send();
  if (response.status === 401) {
    cached = null;
    response = await send();
  }
  if (!response.ok) throw new Error("Wispr Flow could not transcribe this recording.");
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

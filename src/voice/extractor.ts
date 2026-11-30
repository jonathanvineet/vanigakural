import { ExtractedEventSchema } from "@/contracts";
import { localExtractor, type Extractor } from "./controller";

export const extractWithFallback: Extractor = async (text, state) => {
  const local = await localExtractor(text, state);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return local;
  if (state?.materials.some((material) => material.id.startsWith("mock_"))) return local;
  // Keep confirmation and the supported offline vocabulary deterministic.
  if (local.event.confidence >= 0.9 || local.event.event_type === "confirmation" ||
      (local.event.event_type === "unknown" && local.event.quantity != null)) return local;

  const response = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(7500),
  });
  if (response.status === 503) return local;
  if (!response.ok) throw new Error("Online extraction failed");
  const body = await response.json();
  return { event: ExtractedEventSchema.parse(body.event), extractor: "llm" };
};

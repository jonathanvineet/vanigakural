// Fixed-scenario selectors for building/screenshotting each UI state.
// Since M1 these are REAL engine outputs on fixed scenarios (no placeholder numbers).
// For live state use useAppStore() from src/voice/useVoiceSession.ts.
import type { ExtractedEvent, FactoryState, LoggedEvent, Selectors } from "@/contracts";
import { createSeed } from "@/data/seed";
import { applyEvent, buildRecoveryScenarios, simulate } from "@/engine";

export type MockScenario = "baseline" | "after_delay" | "after_option_a";
const TODAY = "2026-11-26";

const delay: ExtractedEvent = {
  event_type: "supplier_delay", material: "aluminium_sheet", quantity: null, unit: null, supplier: "kumar_traders",
  order_id: null, date: null, delay_days: 3, confirmation: null, language_detected: "en", confidence: 0.95, needs_clarification: [],
};

function scenarioState(s: MockScenario): FactoryState {
  const seed = createSeed();
  if (s === "baseline") return seed;
  const delayed = applyEvent(seed, delay);
  if (s === "after_delay") return delayed;
  return buildRecoveryScenarios(delayed, TODAY)[0].apply(delayed);
}

const rivets: ExtractedEvent = { ...delay, event_type: "stock_received", material: "m6_rivet", quantity: 200, unit: "units", delay_days: null, date: TODAY };
const sampleLog: LoggedEvent[] = [{
  id: "evt-mock-1", timestamp: "2026-11-26T10:02:00+05:30", role: "staff",
  raw_transcript: "Two hundred M6 rivets received from Kumar Traders.", edited_transcript: null,
  extracted: rivets, extractor: "scripted", confirmation_outcome: "confirmed", final_values: rivets,
  source: "demo", stt_engine: "scripted", wispr_id: null, stt_latency_ms: null, detected_language: "en",
}];

export function createMockSelectors(scenario: MockScenario = "after_delay"): Selectors {
  const state = scenarioState(scenario);
  const risk = simulate(state, TODAY);
  return {
    getRiskSummary: () => risk,
    getOrders: () => state.orders,
    getMaterials: () => state.materials,
    getRecoveryOptions: () => buildRecoveryScenarios(state, TODAY, risk).map((s) => s.option),
    getEventLog: () => sampleLog,
  };
}

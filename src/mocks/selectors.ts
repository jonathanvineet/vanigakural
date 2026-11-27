// MOCK engine output so P2 can build every UI state before the real engine lands (M1).
// Numbers mirror the section 8 targets but the dates are placeholders, NOT engine-computed.
import type { LoggedEvent, RecoveryOption, RiskResult, Selectors } from "@/contracts";
import { createSeed } from "@/data/seed";

export type MockScenario = "baseline" | "after_delay" | "after_option_a";

const baseline: RiskResult = {
  as_of: "2026-11-26",
  materials: [
    { material_id: "aluminium_sheet", on_hand: 120, required_open_orders: 300, incoming_in_time: 200, incoming_late: 0, shortfall: 0 },
    { material_id: "m6_rivet", on_hand: 800, required_open_orders: 0, incoming_in_time: 0, incoming_late: 0, shortfall: 0 },
  ],
  orders: [
    { order_id: "ORD-104", due_date: "2026-12-05", projected_start: "2026-11-27", projected_finish: "2026-12-02", status: "on_track", late_by_days: 0, reason: "Material on hand plus Kumar Traders PO due 30 Nov." },
    { order_id: "ORD-107", due_date: "2026-12-08", projected_start: "2026-12-03", projected_finish: "2026-12-05", status: "on_track", late_by_days: 0, reason: "Starts after ORD-104." },
  ],
  at_risk_order_ids: [],
  first_impact_date: null,
  warning_lead_days: null,
};

const afterDelay: RiskResult = {
  ...baseline,
  materials: [
    { material_id: "aluminium_sheet", on_hand: 120, required_open_orders: 300, incoming_in_time: 0, incoming_late: 200, shortfall: 180 },
    baseline.materials[1],
  ],
  orders: [
    { order_id: "ORD-104", due_date: "2026-12-05", projected_start: "2026-11-27", projected_finish: "2026-12-06", status: "at_risk", late_by_days: 1, reason: "Waiting for 80 aluminium sheets; Kumar Traders PO now 3 Dec." },
    { order_id: "ORD-107", due_date: "2026-12-08", projected_start: "2026-12-07", projected_finish: "2026-12-09", status: "at_risk", late_by_days: 1, reason: "Starts only after ORD-104 finishes." },
  ],
  at_risk_order_ids: ["ORD-104", "ORD-107"],
  first_impact_date: "2026-12-04", // placeholder
  warning_lead_days: 8, // placeholder; real value computed by engine
};

const afterOptionA: RiskResult = {
  ...baseline,
  materials: [
    { material_id: "aluminium_sheet", on_hand: 120, required_open_orders: 300, incoming_in_time: 180, incoming_late: 200, shortfall: 0 },
    baseline.materials[1],
  ],
};

const optionB: RiskResult = {
  ...afterDelay,
  orders: [
    { ...afterDelay.orders[0], projected_finish: "2026-12-04", status: "on_track", late_by_days: 0, reason: "Protected: all on-hand sheets go to ORD-104 first." },
    { ...afterDelay.orders[1], projected_finish: "2026-12-10", status: "at_risk", late_by_days: 2, reason: "Rescheduled; new date 10 Dec, tell the customer." },
  ],
  at_risk_order_ids: ["ORD-107"],
};

const options: RecoveryOption[] = [
  {
    id: "A",
    kind: "alternative_supplier",
    title: "Buy 180 sheets from Chennai Metal Mart",
    spoken_summary: "Option A. Buy one hundred eighty sheets from Chennai Metal Mart. Arrives in two days, about eight percent costlier. Both orders finish on time.",
    assumptions: ["Supplier is unverified, confirm by phone before ordering", "2-day lead time", "~8% higher price", "Illustrative supplier"],
    unverified_supplier: true,
    result: afterOptionA,
    resolves_order_ids: ["ORD-104", "ORD-107"],
    status: "proposed",
  },
  {
    id: "B",
    kind: "reschedule",
    title: "Reschedule ORD-107 to protect ORD-104",
    spoken_summary: "Option B. Run ORD-104 first with the sheets we have. ORD-104 finishes on time. ORD-107 moves to ten December.",
    assumptions: ["Customer for ORD-107 accepts the new date", "Kumar Traders delivers on 3 Dec"],
    unverified_supplier: false,
    result: optionB,
    resolves_order_ids: ["ORD-104"],
    status: "proposed",
  },
];

const sampleLog: LoggedEvent[] = [
  {
    id: "evt-mock-1",
    timestamp: "2026-11-26T10:02:00+05:30",
    role: "staff",
    raw_transcript: "Two hundred M6 rivets received from Kumar Traders.",
    edited_transcript: null,
    extracted: {
      event_type: "stock_received", material: "m6_rivet", quantity: 200, unit: "units", supplier: "kumar_traders",
      order_id: null, date: "2026-11-26", delay_days: null, confirmation: null, language_detected: "en", confidence: 0.95, needs_clarification: [],
    },
    extractor: "scripted",
    confirmation_outcome: "confirmed",
    final_values: null,
    source: "demo",
    stt_engine: "scripted",
    wispr_id: null,
    stt_latency_ms: null,
    detected_language: "en",
  },
];
sampleLog[0].final_values = sampleLog[0].extracted;

export function createMockSelectors(scenario: MockScenario = "after_delay"): Selectors {
  const seed = createSeed();
  const risk = scenario === "baseline" ? baseline : scenario === "after_delay" ? afterDelay : afterOptionA;
  return {
    getRiskSummary: () => risk,
    getOrders: () => seed.orders,
    getMaterials: () => seed.materials,
    getRecoveryOptions: () => (scenario === "after_delay" ? options : []),
    getEventLog: () => sampleLog,
  };
}

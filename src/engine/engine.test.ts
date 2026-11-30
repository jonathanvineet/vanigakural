import { describe, expect, it } from "vitest";
import { createSeed } from "@/data/seed";
import { applyEvent, buildRecoveryScenarios, simulate } from "@/engine";
import type { ExtractedEvent } from "@/contracts";

const TODAY = "2026-11-26";
const ev = (p: Partial<ExtractedEvent>): ExtractedEvent => ({
  event_type: "unknown", material: null, quantity: null, unit: null, supplier: null, order_id: null, date: null,
  delay_days: null, confirmation: null, language_detected: "en", confidence: 0.9, needs_clarification: [], ...p,
});
const delay3 = ev({ event_type: "supplier_delay", supplier: "kumar_traders", material: "aluminium_sheet", delay_days: 3 });
const delayed = () => applyEvent(createSeed(), delay3);

describe("engine: baseline", () => {
  it("both orders on track before the delay, no shortfall", () => {
    const r = simulate(createSeed(), TODAY);
    expect(r.at_risk_order_ids).toEqual([]);
    expect(r.materials.find((m) => m.material_id === "aluminium_sheet")!.shortfall).toBe(0);
    expect(r.first_impact_date).toBeNull();
  });
});

describe("engine: Kumar Traders 3 days late (section 8 targets)", () => {
  it("moves the PO to 3 Dec", () => {
    expect(delayed().purchase_orders[0].expected_date).toBe("2026-12-03");
  });
  it("shortfall is 180", () => {
    const r = simulate(delayed(), TODAY);
    expect(r.materials.find((m) => m.material_id === "aluminium_sheet")!.shortfall).toBe(180);
  });
  it("risk summary starts with a capital letter", async () => {
    const { riskSummary } = await import("@/engine/answers");
    expect(riskSummary(delayed(), simulate(delayed(), TODAY))).toMatch(/^Two orders are at risk: ORD-104/);
  });
  it("both orders at risk", () => {
    const r = simulate(delayed(), TODAY);
    expect(r.at_risk_order_ids).toEqual(["ORD-104", "ORD-107"]);
    expect(r.orders.find((o) => o.order_id === "ORD-104")!.reason).toMatch(/Kumar Traders/);
  });
  it("computes the warning lead time from the first line stall", () => {
    const r = simulate(delayed(), TODAY);
    expect(r.first_impact_date).toBe("2026-11-30");
    expect(r.warning_lead_days).toBe(4);
  });
  it("Option A (alternative supplier, 180 sheets) resolves both", () => {
    const [a] = buildRecoveryScenarios(delayed(), TODAY);
    expect(a.option.id).toBe("A");
    expect(a.option.title).toMatch(/180/);
    expect(a.option.unverified_supplier).toBe(true);
    expect(a.option.result.at_risk_order_ids).toEqual([]);
    expect(a.option.resolves_order_ids).toEqual(["ORD-104", "ORD-107"]);
  });
  it("Option B protects ORD-104 and moves ORD-107 to a new date", () => {
    const b = buildRecoveryScenarios(delayed(), TODAY).find((s) => s.option.id === "B")!;
    const o104 = b.option.result.orders.find((o) => o.order_id === "ORD-104")!;
    const o107 = b.option.result.orders.find((o) => o.order_id === "ORD-107")!;
    expect(o104.status).toBe("on_track");
    expect(o107.projected_finish).toBe("2026-12-09");
    expect(b.option.resolves_order_ids).toEqual(["ORD-104"]);
  });
  it("approving Option A persists and clears the risk", () => {
    const [a] = buildRecoveryScenarios(delayed(), TODAY);
    expect(simulate(a.apply(delayed()), TODAY).at_risk_order_ids).toEqual([]);
  });
  it("no options when nothing is at risk", () => {
    expect(buildRecoveryScenarios(createSeed(), TODAY)).toEqual([]);
  });
});

describe("engine: stock events", () => {
  it("200 aluminium sheets received from Kumar Traders → stock 320, PO fulfilled", () => {
    const s = applyEvent(createSeed(), ev({ event_type: "stock_received", material: "aluminium_sheet", quantity: 200, supplier: "kumar_traders" }));
    expect(s.materials.find((m) => m.id === "aluminium_sheet")!.on_hand).toBe(320);
    expect(s.purchase_orders[0].status).toBe("received");
  });
  it("rivets received do not touch aluminium risk", () => {
    const s = applyEvent(createSeed(), ev({ event_type: "stock_received", material: "m6_rivet", quantity: 200, supplier: "kumar_traders" }));
    expect(s.materials.find((m) => m.id === "m6_rivet")!.on_hand).toBe(1000);
    expect(s.purchase_orders[0].status).toBe("open");
  });
  it("material used reduces stock", () => {
    const s = applyEvent(createSeed(), ev({ event_type: "material_used", material: "aluminium_sheet", quantity: 20 }));
    expect(s.materials.find((m) => m.id === "aluminium_sheet")!.on_hand).toBe(100);
  });
  it("does not mutate the input state", () => {
    const seed = createSeed();
    applyEvent(seed, delay3);
    expect(seed.purchase_orders[0].expected_date).toBe("2026-11-30");
  });
});

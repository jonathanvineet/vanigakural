import { describe, expect, it } from "vitest";
import { ExtractedEventSchema, LoggedEventSchema } from "@/contracts";
import { createMockSelectors } from "./selectors";
import { createSeed } from "@/data/seed";
import { todayIso } from "@/data/clock";

describe("M0 contracts + seed", () => {
  it("mock event log validates against the frozen schema", () => {
    for (const e of createMockSelectors().getEventLog()) {
      expect(LoggedEventSchema.safeParse(e).success).toBe(true);
    }
  });

  it("rejects malformed extraction", () => {
    expect(ExtractedEventSchema.safeParse({ event_type: "stock_received" }).success).toBe(false);
  });

  it("seed matches the brief", () => {
    const s = createSeed();
    const al = s.materials.find((m) => m.id === "aluminium_sheet")!;
    expect(al.on_hand).toBe(120);
    expect(s.orders.reduce((n, o) => n + o.material_required, 0)).toBe(300);
  });

  it("today is Thu 26 Nov 2026 IST", () => {
    expect(todayIso()).toBe("2026-11-26");
  });

  it("mock after-delay shortfall is 180", () => {
    const r = createMockSelectors("after_delay").getRiskSummary();
    expect(r.materials[0].shortfall).toBe(180);
    expect(r.at_risk_order_ids).toEqual(["ORD-104", "ORD-107"]);
  });
});

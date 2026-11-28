import { expect, it } from "vitest";
import { createRepository, MemoryRepository } from "@/data/repositories";
import { AppStore } from "@/data/store";
import { simulate } from "@/engine/simulate";
import { buildRecoveryScenarios } from "@/engine/recovery";
import { VoiceController } from "@/voice/controller";
import { PRECAST_DEMO_STEPS, PRECAST_DELAY, runDemoStep } from "@/voice/demo";
import { extractLocal } from "@/nlu/extractLocal";
import rows from "./rows.json";
import { createPrecastSeed } from "./seed";

const day = "2026-11-26";

it("joins casting batches to customer lots and calculates material demand from recipe and drawing rows", () => {
  const seed = createRepository().getState();
  expect(seed.orders.map((order) => order.id)).toEqual(["ORD-241", "ORD-242"]);
  expect(seed.orders[0]).toMatchObject({
    project: "West Harbour Logistics Park", production_batch: "CAST-501", quantity: 20, material_required: 5600,
    components: [{ material_id: "manufactured_sand", quantity: 11520 }, { material_id: "coarse_aggregate", quantity: 18080 }, { material_id: "rebar", quantity: 1320 }],
  });
  expect(seed.materials[0]).toMatchObject({ unit: "kg", on_hand: 3360 });
  for (const stock of rows.stock_daily) expect(stock.OpeningQty + stock.InQty - stock.OutQty).toBe(stock.ClosingQty);
  expect(simulate(seed, day).at_risk_order_ids).toEqual([]);
});

it("can stall on a secondary input and only proposes suppliers for the needed material", () => {
  const seed = createPrecastSeed();
  seed.materials.find((material) => material.id === "rebar")!.on_hand = 0;
  seed.purchase_orders.find((order) => order.material_id === "rebar")!.expected_date = "2026-12-10";
  const risk = simulate(seed, day);
  expect(risk.first_impact_date).toBe(day);
  expect(risk.materials.find((material) => material.material_id === "rebar")?.shortfall).toBe(1900);
  expect(risk.orders[0].projected_start).toBe("2026-12-10");
  expect(buildRecoveryScenarios(seed, day, risk).find(({ option }) => option.id === "A")).toBeUndefined();
});

it("runs the new offline workflow and preserves a delayed alternative purchase", async () => {
  const store = new AppStore(new MemoryRepository(createPrecastSeed));
  const controller = new VoiceController(store);
  for (let i = 0; i < PRECAST_DEMO_STEPS.length; i++) {
    await runDemoStep(controller, i, PRECAST_DEMO_STEPS);
    if (i === 2) {
      expect(store.risk().at_risk_order_ids).toEqual(["ORD-241", "ORD-242"]);
      expect(store.risk().warning_lead_days).toBe(4);
      expect(store.risk().materials[0].shortfall).toBe(5040);
      expect(store.state.purchase_orders.find((po) => po.id === "PO-701")?.expected_date).toBe("2026-12-03");
      expect(store.state.purchase_orders.find((po) => po.id === "PO-703")?.quantity).toBe(500);
    }
  }
  expect(store.risk().at_risk_order_ids).toEqual([]);
  expect(store.decisions()[0]?.option_id).toBe("A");
  await controller.typeInstead("Delta Build Materials cement is delayed until December 9");
  expect(store.state.purchase_orders.find((po) => po.id === "PO-ALT-1")?.expected_date).toBe("2026-12-09");
  expect(store.recoveryOptions().find((option) => option.id === "A")).toBeUndefined();
});

it("recognizes mock supplier language and keeps unsupported tonne amounts out of local stock updates", () => {
  expect(extractLocal(PRECAST_DELAY)).toMatchObject({ material: "cement", supplier: "bay_cement", delay_days: 3 });
  expect(extractLocal("400 kg 20 mm aggregate received from Ridge Aggregates")).toMatchObject({ quantity: 400, unit: "kg" });
  expect(extractLocal("5 tonnes of cement received").quantity).toBeNull();
});

// Illustrative demo data only. Engine parameters are provisional until M1 tunes them (see docs/DECISIONS.md).
import type { FactoryState } from "@/contracts";

export const FACTORY_NAME = "Ambattur Components";

export function createSeed(): FactoryState {
  return {
    materials: [
      {
        id: "aluminium_sheet",
        name: "Aluminium sheet",
        aliases: ["aluminium", "aluminum", "alu", "sheets", "sheet", "aluminium sheets"],
        unit: "sheets",
        on_hand: 120,
      },
      {
        id: "m6_rivet",
        name: "M6 rivets",
        aliases: ["rivet", "rivets", "m6", "m6 rivet"],
        unit: "units",
        on_hand: 800,
      },
    ],
    orders: [
      {
        id: "ORD-104",
        product: "Aluminium brackets",
        quantity: 500,
        due_date: "2026-12-05",
        material_id: "aluminium_sheet",
        material_required: 200,
        production_days: 4,
      },
      {
        id: "ORD-107",
        product: "Aluminium brackets",
        quantity: 200,
        due_date: "2026-12-08",
        material_id: "aluminium_sheet",
        material_required: 100,
        production_days: 3,
      },
    ],
    suppliers: [
      { id: "kumar_traders", name: "Kumar Traders", aliases: ["kumar", "kumar traders", "kumar trader"], verified: true },
      {
        id: "chennai_metal_mart",
        name: "Chennai Metal Mart",
        aliases: ["chennai metal", "metal mart", "chennai metal mart"],
        verified: false,
        lead_time_days: 2,
        max_supply: 200,
        price_delta_pct: 8,
      },
    ],
    purchase_orders: [
      {
        id: "PO-311",
        supplier_id: "kumar_traders",
        material_id: "aluminium_sheet",
        quantity: 200, // provisional, see docs/DECISIONS.md
        due_date: "2026-11-30",
        expected_date: "2026-11-30",
        status: "open",
      },
    ],
    plan: { allocation: "pro_rata", deferred_order_ids: [] },
  };
}

// Recovery options = the engine re-run on a modified scenario. Dates always come from simulate().
import type { FactoryState, IsoDate, PurchaseOrder, RecoveryOption, RiskResult } from "@/contracts";
import { simulate } from "./simulate";
import { addDays, spokenDate } from "./dates";
import { numberToWords } from "@/nlu/numbers";

export interface Scenario {
  option: RecoveryOption;
  /** State to persist if the owner approves. */
  apply: (s: FactoryState) => FactoryState;
}

const ALT_PO_ID = "PO-ALT-1";

export function buildRecoveryScenarios(state: FactoryState, asOf: IsoDate, base: RiskResult = simulate(state, asOf)): Scenario[] {
  if (base.at_risk_order_ids.length === 0) return [];
  const out: Scenario[] = [];

  // A: buy the shortfall from an (unverified) alternative supplier.
  const candidates = base.materials.filter((m) => m.shortfall > 0).flatMap((short) =>
    state.suppliers.filter((s) => !s.verified && s.max_supply && s.lead_time_days != null &&
      (!s.materials || s.materials.includes(short.material_id)) && !state.purchase_orders.some((po) =>
        po.status === "open" && po.supplier_id === s.id && po.material_id === short.material_id))
      .map((alt) => ({ short, alt })));
  const candidate = candidates[0];
  if (candidate) {
    const { short, alt } = candidate;
    const qty = Math.min(short.shortfall, alt.max_supply!);
    const arrival = addDays(asOf, alt.lead_time_days!);
    let id = ALT_PO_ID;
    for (let i = 2; state.purchase_orders.some((po) => po.id === id); i++) id = `PO-ALT-${i}`;
    const apply = (s: FactoryState): FactoryState => {
      const n = structuredClone(s);
      const po: PurchaseOrder = {
        id, supplier_id: alt.id, material_id: short.material_id, quantity: qty,
        due_date: arrival, expected_date: arrival, status: "open",
      };
      n.purchase_orders.push(po);
      return n;
    };
    const result = simulate(apply(state), asOf);
    const resolves = base.at_risk_order_ids.filter((id) => !result.at_risk_order_ids.includes(id));
    const material = state.materials.find((m) => m.id === short.material_id)!;
    const item = material.unit === "kg" ? `kg of ${material.name}` : material.unit === "sheets" ? "aluminium sheets" : material.name;
    const spokenItem = material.unit === "kg" ? `kilograms of ${material.name}` : material.unit === "sheets" ? "sheets" : item;
    out.push({
      apply,
      option: {
        id: "A", kind: "alternative_supplier",
        title: `Buy ${qty} ${item} from ${alt.name}`,
        spoken_summary:
          `Option A. Buy ${numberToWords(qty)} ${spokenItem} from ${alt.name}. Arrives ${spokenDate(arrival)}, about ${numberToWords(alt.price_delta_pct ?? 0)} percent costlier. ` +
          (result.at_risk_order_ids.length === 0 ? "All orders finish on time." : `Still at risk: ${result.at_risk_order_ids.join(", ")}.`),
        assumptions: [
          `${alt.name} is unverified: confirm by phone before ordering`,
          `${alt.lead_time_days}-day lead time, arriving ${spokenDate(arrival)}`,
          `About ${alt.price_delta_pct ?? 0}% higher price`,
          "Illustrative supplier and prices",
        ],
        unverified_supplier: true, result, resolves_order_ids: resolves, status: "proposed",
      },
    });
  }

  // B: give all material to the earliest-due at-risk order and move the other at-risk orders back.
  const atRisk = base.orders.filter((o) => o.status === "at_risk").sort((a, b) => a.due_date.localeCompare(b.due_date));
  if (atRisk.length >= 2) {
    const protect = atRisk[0].order_id;
    const defer = atRisk.slice(1).map((o) => o.order_id);
    const apply = (s: FactoryState): FactoryState => ({
      ...structuredClone(s),
      plan: { allocation: "priority", deferred_order_ids: [...new Set([...s.plan.deferred_order_ids, ...defer])] },
    });
    const result = simulate(apply(state), asOf);
    if (!result.at_risk_order_ids.includes(protect)) {
      const moved = defer.map((id) => result.orders.find((o) => o.order_id === id)!);
      const movedText = moved.map((o) => `${o.order_id} moves to ${o.projected_finish ? spokenDate(o.projected_finish) : "a later date"}`).join(", ");
      out.push({
        apply,
        option: {
          id: "B", kind: "reschedule",
          title: `Reschedule ${defer.join(", ")} to protect ${protect}`,
          spoken_summary: `Option B. Prioritize materials for ${protect}. ${protect} finishes on time. ${movedText}.`,
          assumptions: [
            `Customer for ${defer.join(", ")} accepts the new date`,
            "Current supplier deliveries arrive on their expected dates",
          ],
          unverified_supplier: false, result,
          resolves_order_ids: base.at_risk_order_ids.filter((id) => !result.at_risk_order_ids.includes(id)),
          status: "proposed",
        },
      });
    }
  }
  return out;
}

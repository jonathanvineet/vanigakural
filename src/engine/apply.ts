// Apply a CONFIRMED event to factory state. Pure. Callers must only pass confirmed values.
import type { ExtractedEvent, FactoryState, PurchaseOrder } from "@/contracts";
import { addDays } from "./dates";
import { todayIso } from "@/data/clock";

export class ApplyError extends Error {}

const clone = (s: FactoryState): FactoryState => structuredClone(s);

/** Open POs a supplier_delay or stock event could refer to. */
export function matchingPos(state: FactoryState, e: Pick<ExtractedEvent, "supplier" | "material">): PurchaseOrder[] {
  return state.purchase_orders.filter(
    (p) => p.status === "open" && (!e.supplier || p.supplier_id === e.supplier) && (!e.material || p.material_id === e.material),
  );
}

export function applyEvent(state: FactoryState, e: ExtractedEvent, asOf: string = todayIso()): FactoryState {
  const next = clone(state);
  const mat = e.material ? next.materials.find((m) => m.id === e.material) : undefined;
  if (mat && e.unit && mat.unit !== e.unit) throw new ApplyError(`Expected ${mat.unit} for ${mat.name}`);

  switch (e.event_type) {
    case "stock_received": {
      if (!mat || e.quantity == null) throw new ApplyError("stock_received needs material and quantity");
      if (e.date && e.date > asOf) {
        const pos = matchingPos(next, e);
        if (pos.length !== 1) throw new ApplyError("Expected delivery must match one open PO");
        pos[0].expected_date = e.date;
        pos[0].quantity = e.quantity;
        return next;
      }
      mat.on_hand += e.quantity;
      // Received against an open PO from the named supplier: reduce what is still expected.
      if (e.supplier) {
        const matches = matchingPos(next, e);
        if (matches.length > 1) throw new ApplyError("Receipt matches multiple open purchase lines");
        const po = matches[0];
        if (po) {
          po.quantity = Math.max(0, po.quantity - e.quantity);
          if (po.quantity === 0) po.status = "received";
        }
      }
      return next;
    }
    case "stock_shortage": {
      if (!mat || e.quantity == null) throw new ApplyError("stock_shortage needs material and quantity");
      // A delivery came short: the missing amount will not arrive on the open PO. Without a PO, stock is written down.
      const matches = matchingPos(next, e);
      if (matches.length > 1) throw new ApplyError("Shortage matches multiple open purchase lines");
      const po = matches[0];
      if (po) po.quantity = Math.max(0, po.quantity - e.quantity);
      else mat.on_hand = Math.max(0, mat.on_hand - e.quantity);
      return next;
    }
    case "material_used": {
      if (!mat || e.quantity == null) throw new ApplyError("material_used needs material and quantity");
      mat.on_hand = Math.max(0, mat.on_hand - e.quantity);
      return next;
    }
    case "supplier_delay": {
      const pos = matchingPos(next, e);
      if (pos.length !== 1) throw new ApplyError("supplier_delay must match exactly one open PO");
      const po = pos[0];
      if (e.date) po.expected_date = e.date;
      else if (e.delay_days != null) po.expected_date = addDays(po.expected_date, e.delay_days);
      else throw new ApplyError("supplier_delay needs delay_days or date");
      return next;
    }
    default:
      return next;
  }
}

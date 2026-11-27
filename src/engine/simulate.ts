// Deterministic production simulation. Pure: (state, asOf) → RiskResult. No LLM input.
//
// Model (tuned so the section 8 demo targets hold; see DECISIONS.md):
// - One line, capacity 1 production-day per working day (Mon–Fri).
// - Orders run earliest-due-date first (deferred orders go last); preemptive per day.
// - Material is reserved per order when it arrives (pro_rata by remaining need, or priority in line order).
// - An order progresses pro-rata on whatever reserved material it has (partial start allowed).
// - Arrivals are available from their expected date.
import type {
  FactoryState, IsoDate, MaterialId, MaterialPosition, Order, OrderId, OrderRisk, PurchaseOrder, RiskResult,
} from "@/contracts";
import { addDays, diffDays, shortDate, weekday } from "./dates";

const EPS = 1e-9;
export const WORKING_WEEKDAYS = [1, 2, 3, 4, 5];
const HORIZON_DAYS = 120;

export function lineOrder(state: FactoryState): Order[] {
  const deferred = new Set(state.plan.deferred_order_ids);
  return [...state.orders].sort((a, b) => {
    const da = deferred.has(a.id) ? 1 : 0;
    const db = deferred.has(b.id) ? 1 : 0;
    return da - db || a.due_date.localeCompare(b.due_date) || a.id.localeCompare(b.id);
  });
}

interface Sim {
  remainingDays: Map<OrderId, number>;
  reserved: Map<OrderId, number>;
  consumed: Map<OrderId, number>;
  start: Map<OrderId, IsoDate>;
  finish: Map<OrderId, IsoDate>;
  firstStall: Map<MaterialId, IsoDate>;
}

export function simulate(state: FactoryState, asOf: IsoDate): RiskResult {
  const orders = lineOrder(state);
  const rate = (o: Order) => o.material_required / o.production_days;
  const sim: Sim = {
    remainingDays: new Map(orders.map((o) => [o.id, o.production_days])),
    reserved: new Map(orders.map((o) => [o.id, 0])),
    consumed: new Map(orders.map((o) => [o.id, 0])),
    start: new Map(), finish: new Map(), firstStall: new Map(),
  };
  const pool = new Map<MaterialId, number>();

  const allocate = (material: MaterialId, amount: number) => {
    const needers = orders
      .filter((o) => o.material_id === material && !sim.finish.has(o.id))
      .map((o) => ({ o, need: Math.max(0, o.material_required - sim.consumed.get(o.id)! - sim.reserved.get(o.id)!) }))
      .filter((x) => x.need > EPS);
    const totalNeed = needers.reduce((s, x) => s + x.need, 0);
    let left = amount;
    if (state.plan.allocation === "pro_rata" && totalNeed > amount) {
      for (const x of needers) sim.reserved.set(x.o.id, sim.reserved.get(x.o.id)! + (amount * x.need) / totalNeed);
      left = 0;
    } else {
      for (const x of needers) {
        const give = Math.min(x.need, left);
        sim.reserved.set(x.o.id, sim.reserved.get(x.o.id)! + give);
        left -= give;
      }
    }
    pool.set(material, (pool.get(material) ?? 0) + left);
  };

  // Free pool stock can top up any order later (only exists when supply exceeded need).
  const topUp = (o: Order) => {
    const free = pool.get(o.material_id) ?? 0;
    const need = o.material_required - sim.consumed.get(o.id)! - sim.reserved.get(o.id)!;
    if (free > EPS && need > EPS) {
      const give = Math.min(free, need);
      sim.reserved.set(o.id, sim.reserved.get(o.id)! + give);
      pool.set(o.material_id, free - give);
    }
  };

  const materialIds = new Set(orders.map((o) => o.material_id));
  for (const m of state.materials) if (materialIds.has(m.id)) allocate(m.id, m.on_hand);

  const pending: PurchaseOrder[] = state.purchase_orders
    .filter((p) => p.status === "open" && materialIds.has(p.material_id))
    .sort((a, b) => a.expected_date.localeCompare(b.expected_date));

  for (let i = 0; i < HORIZON_DAYS && sim.finish.size < orders.length; i++) {
    const day = addDays(asOf, i);
    while (pending.length && pending[0].expected_date <= day) {
      const po = pending.shift()!;
      allocate(po.material_id, po.quantity);
    }
    if (!WORKING_WEEKDAYS.includes(weekday(day))) continue;

    let capacity = 1;
    for (const o of orders) {
      if (sim.finish.has(o.id) || capacity < EPS) continue;
      topUp(o);
      const r = rate(o);
      const rem = sim.remainingDays.get(o.id)!;
      const can = Math.min(capacity, rem, sim.reserved.get(o.id)! / r);
      if (can > EPS) {
        if (!sim.start.has(o.id)) sim.start.set(o.id, day);
        sim.remainingDays.set(o.id, rem - can);
        sim.reserved.set(o.id, sim.reserved.get(o.id)! - can * r);
        sim.consumed.set(o.id, sim.consumed.get(o.id)! + can * r);
        capacity -= can;
        if (rem - can < 1e-6) sim.finish.set(o.id, day);
      }
    }
    if (capacity > 1e-6) {
      for (const o of orders) {
        if (!sim.finish.has(o.id) && !sim.firstStall.has(o.material_id)) sim.firstStall.set(o.material_id, day);
      }
    }
  }

  // Material positions
  const materials: MaterialPosition[] = state.materials.map((m) => {
    const required = state.orders.filter((o) => o.material_id === m.id).reduce((s, o) => s + o.material_required, 0);
    const stall = sim.firstStall.get(m.id);
    const open = state.purchase_orders.filter((p) => p.status === "open" && p.material_id === m.id);
    const inTime = open.filter((p) => !stall || p.expected_date <= stall).reduce((s, p) => s + p.quantity, 0);
    const late = open.filter((p) => stall && p.expected_date > stall).reduce((s, p) => s + p.quantity, 0);
    return {
      material_id: m.id, on_hand: m.on_hand, required_open_orders: required,
      incoming_in_time: inTime, incoming_late: late,
      shortfall: Math.max(0, Math.round(required - (m.on_hand + inTime))),
    };
  });

  const orderRisks: OrderRisk[] = state.orders.map((o) => {
    const finish = sim.finish.get(o.id) ?? null;
    const late = finish ? Math.max(0, diffDays(o.due_date, finish)) : null;
    const atRisk = finish === null || late! > 0;
    return {
      order_id: o.id, due_date: o.due_date,
      projected_start: sim.start.get(o.id) ?? null, projected_finish: finish,
      status: atRisk ? "at_risk" : "on_track",
      late_by_days: late ?? 0,
      reason: reasonFor(state, o, finish, late, sim.firstStall.get(o.material_id) ?? null),
    };
  });

  const stalls = [...sim.firstStall.values()].sort();
  const firstImpact = stalls[0] ?? null;
  return {
    as_of: asOf, materials, orders: orderRisks,
    at_risk_order_ids: orderRisks.filter((r) => r.status === "at_risk").map((r) => r.order_id),
    first_impact_date: firstImpact,
    warning_lead_days: firstImpact ? diffDays(asOf, firstImpact) : null,
  };
}

function reasonFor(state: FactoryState, o: Order, finish: IsoDate | null, late: number | null, stall: IsoDate | null): string {
  const deferred = state.plan.deferred_order_ids.includes(o.id);
  if (finish === null) return "Not enough material arrives in the plan to finish this order.";
  if (late === 0) {
    const slack = diffDays(finish, o.due_date);
    return `Finishes ${shortDate(finish)}${slack > 0 ? `, ${slack} day${slack > 1 ? "s" : ""} before due` : ", on the due date"}.`;
  }
  const latePo = state.purchase_orders
    .filter((p) => p.status === "open" && p.material_id === o.material_id && stall && p.expected_date > stall)
    .sort((a, b) => a.expected_date.localeCompare(b.expected_date))[0];
  const supplier = latePo && state.suppliers.find((s) => s.id === latePo.supplier_id)?.name;
  const why = deferred
    ? "Rescheduled behind other orders"
    : latePo
      ? `Waiting for material: ${supplier} delivery now ${shortDate(latePo.expected_date)}`
      : "Line is busy with earlier orders";
  return `${why}. Finishes ${shortDate(finish)}, ${late} day${late! > 1 ? "s" : ""} late.`;
}

// Deterministic production simulation. Pure: (state, asOf) → RiskResult. No LLM input.
//
// Model (tuned so the section 8 demo targets hold; see docs/DECISIONS.md):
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
  reserved: Map<string, number>;
  consumed: Map<string, number>;
  start: Map<OrderId, IsoDate>;
  finish: Map<OrderId, IsoDate>;
  firstStall: Map<MaterialId, IsoDate>;
}

function requirements(order: Order) {
  return [{ material_id: order.material_id, quantity: order.material_required }, ...(order.components ?? [])]
    .filter((component) => component.quantity > 0);
}

export function simulate(state: FactoryState, asOf: IsoDate): RiskResult {
  const orders = lineOrder(state);
  const components = new Map(orders.map((order) => [order.id, requirements(order)]));
  const key = (order: Order, material: MaterialId) => `${order.id}/${material}`;
  const sim: Sim = {
    remainingDays: new Map(orders.map((o) => [o.id, o.production_days])),
    reserved: new Map(),
    consumed: new Map(),
    start: new Map(), finish: new Map(), firstStall: new Map(),
  };
  const pool = new Map<MaterialId, number>();
  const reserved = (o: Order, material: MaterialId) => sim.reserved.get(key(o, material)) ?? 0;
  const consumed = (o: Order, material: MaterialId) => sim.consumed.get(key(o, material)) ?? 0;
  const demand = (o: Order, material: MaterialId) => components.get(o.id)!.find((c) => c.material_id === material)?.quantity ?? 0;
  const remainingNeed = (o: Order, material: MaterialId) => Math.max(0, demand(o, material) - consumed(o, material) - reserved(o, material));

  const allocate = (material: MaterialId, amount: number) => {
    const needers = orders
      .filter((o) => !sim.finish.has(o.id))
      .map((o) => ({ o, need: remainingNeed(o, material) }))
      .filter((x) => x.need > EPS);
    const totalNeed = needers.reduce((s, x) => s + x.need, 0);
    let left = amount;
    if (state.plan.allocation === "pro_rata" && totalNeed > amount) {
      for (const x of needers) sim.reserved.set(key(x.o, material), reserved(x.o, material) + (amount * x.need) / totalNeed);
      left = 0;
    } else {
      for (const x of needers) {
        const give = Math.min(x.need, left);
        sim.reserved.set(key(x.o, material), reserved(x.o, material) + give);
        left -= give;
      }
    }
    pool.set(material, (pool.get(material) ?? 0) + left);
  };

  // Free pool stock can top up any order later (only exists when supply exceeded need).
  const topUp = (o: Order, material: MaterialId) => {
    const free = pool.get(material) ?? 0;
    const need = remainingNeed(o, material);
    if (free > EPS && need > EPS) {
      const give = Math.min(free, need);
      sim.reserved.set(key(o, material), reserved(o, material) + give);
      pool.set(material, free - give);
    }
  };

  const materialIds = new Set([...components.values()].flatMap((items) => items.map((item) => item.material_id)));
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
      const inputs = components.get(o.id)!;
      for (const { material_id } of inputs) topUp(o, material_id);
      const rem = sim.remainingDays.get(o.id)!;
      const can = Math.min(capacity, rem, ...inputs.map(({ material_id, quantity }) =>
        reserved(o, material_id) / (quantity / o.production_days)));
      if (can > EPS) {
        if (!sim.start.has(o.id)) sim.start.set(o.id, day);
        sim.remainingDays.set(o.id, rem - can);
        for (const { material_id, quantity } of inputs) {
          const used = can * quantity / o.production_days;
          sim.reserved.set(key(o, material_id), reserved(o, material_id) - used);
          sim.consumed.set(key(o, material_id), consumed(o, material_id) + used);
        }
        capacity -= can;
        if (rem - can < 1e-6) sim.finish.set(o.id, day);
      }
    }
    if (capacity > 1e-6) {
      for (const o of orders) {
        if (sim.finish.has(o.id)) continue;
        for (const { material_id } of components.get(o.id)!) {
          if (reserved(o, material_id) < EPS && !sim.firstStall.has(material_id)) sim.firstStall.set(material_id, day);
        }
      }
    }
  }

  // Material positions
  const materials: MaterialPosition[] = state.materials.map((m) => {
    const required = orders.reduce((s, o) => s + demand(o, m.id), 0);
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
      reason: reasonFor(state, o, finish, late, sim.firstStall),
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

function reasonFor(state: FactoryState, o: Order, finish: IsoDate | null, late: number | null, stalls: Map<MaterialId, IsoDate>): string {
  const deferred = state.plan.deferred_order_ids.includes(o.id);
  if (finish === null) return "Not enough material arrives in the plan to finish this order.";
  if (late === 0) {
    const slack = diffDays(finish, o.due_date);
    return `Finishes ${shortDate(finish)}${slack > 0 ? `, ${slack} day${slack > 1 ? "s" : ""} before due` : ", on the due date"}.`;
  }
  const materialIds = new Set(requirements(o).map((item) => item.material_id));
  const latePo = state.purchase_orders
    .filter((p) => {
      const stall = stalls.get(p.material_id);
      return p.status === "open" && materialIds.has(p.material_id) && stall && p.expected_date > stall;
    })
    .sort((a, b) => a.expected_date.localeCompare(b.expected_date))[0];
  const supplier = latePo && state.suppliers.find((s) => s.id === latePo.supplier_id)?.name;
  const why = deferred
    ? "Rescheduled behind other orders"
    : latePo
      ? `Waiting for material: ${supplier} delivery now ${shortDate(latePo.expected_date)}`
      : "Line is busy with earlier orders";
  return `${why}. Finishes ${shortDate(finish)}, ${late} day${late! > 1 ? "s" : ""} late.`;
}

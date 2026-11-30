// The desk's anchor visual: the production plan as a day-by-day board.
// Every mark comes from engine output (RiskResult) and open purchase orders; nothing is drawn for decoration.
import type { Material, Order, PurchaseOrder, RiskResult, Supplier } from "@/contracts";
import { addDays, diffDays, shortDate, weekday } from "@/engine/dates";

interface Props {
  risk: RiskResult;
  orders: Order[];
  deliveries: PurchaseOrder[];
  materials: Material[];
  suppliers: Supplier[];
  labels?: { production: string; pastDue: string; due: string; delivery: string; stalls: string; computed: string };
}

const DAY = ["S", "M", "T", "W", "T", "F", "S"];

const KEY = { production: "Production", pastDue: "Past due date", due: "Due", delivery: "Delivery", stalls: "Line stalls", computed: "Illustrative demo data · computed by the engine" };

export function PlanBoard({ risk, orders, deliveries, materials, suppliers, labels = KEY }: Props) {
  const start = risk.as_of;
  const dates = [
    ...risk.orders.flatMap((o) => [o.due_date, o.projected_finish]),
    ...deliveries.flatMap((p) => [p.expected_date, p.due_date]),
    risk.first_impact_date,
  ].filter((d): d is string => Boolean(d) && d! >= start);
  const last = dates.reduce((max, d) => (d > max ? d : max), addDays(start, 6));
  const span = Math.min(42, diffDays(start, last) + 2);
  const days = Array.from({ length: span }, (_, i) => addDays(start, i));
  const col = (d: string) => Math.max(0, Math.min(span - 1, diffDays(start, d))) + 2; // grid line 1 is the label column
  const stall = risk.first_impact_date;
  const rows = 1 + risk.orders.length + deliveries.length;
  const body = `2 / ${rows + 1}`; // every row below the day header

  return (
    <figure className="sg-plan" aria-label="Production plan by day">
      <div className="sg-plan-grid" style={{ ["--days" as string]: span }}>
        <div className="sg-plan-corner" style={{ gridRow: 1 }} />
        {days.map((d, i) => (
          <div key={d} className={`sg-plan-day${[0, 6].includes(weekday(d)) ? " sg-plan-off" : ""}${i === 0 ? " sg-plan-today" : ""}${d === stall ? " sg-plan-stall-day" : ""}`}
            style={{ gridColumn: i + 2, gridRow: 1 }} title={shortDate(d)}>
            <span>{DAY[weekday(d)]}</span><b>{Number(d.slice(8))}</b>
          </div>
        ))}

        {/* Full-height column tints: weekends (the line runs Mon–Fri), today, and the stall day. */}
        {days.map((d, i) => [0, 6].includes(weekday(d)) && (
          <div key={`off-${d}`} className="sg-plan-shade" style={{ gridColumn: i + 2, gridRow: body }} aria-hidden="true" />
        ))}
        <div className="sg-plan-now" style={{ gridColumn: 2, gridRow: body }} aria-hidden="true" />
        {stall && <div className="sg-plan-stall" style={{ gridColumn: col(stall), gridRow: body }} aria-hidden="true"><span>{labels.stalls}</span></div>}

        {risk.orders.map((o, index) => {
          const row = index + 2;
          const order = orders.find((item) => item.id === o.order_id);
          const late = o.status === "at_risk";
          const from = o.projected_start ? col(o.projected_start) : 2;
          const to = o.projected_finish ? col(o.projected_finish) + 1 : span + 2;
          const due = col(o.due_date);
          const label = `${o.order_id}: ${o.projected_start ? `starts ${shortDate(o.projected_start)}` : "not started"}, `
            + `${o.projected_finish ? `finishes ${shortDate(o.projected_finish)}` : "no finish date"}, due ${shortDate(o.due_date)}${late ? `, ${o.late_by_days} days late` : ""}`;
          return [
            <div key={`${o.order_id}-l`} className="sg-plan-label" style={{ gridRow: row }}><b>{o.order_id}</b><span>{order?.product}</span></div>,
            <div key={`${o.order_id}-b`} className={`sg-plan-bar${late ? " sg-plan-late" : ""}`} role="img" aria-label={label}
              style={{ gridColumn: `${from} / ${to}`, gridRow: row }}>
              {late && o.projected_finish && o.projected_finish > o.due_date && (
                <i style={{ width: `${(100 * (to - due - 1)) / Math.max(1, to - from)}%` }} />
              )}
            </div>,
            <div key={`${o.order_id}-d`} className="sg-plan-due" style={{ gridColumn: due, gridRow: row }} title={`Due ${shortDate(o.due_date)}`} aria-hidden="true" />,
          ];
        })}

        {deliveries.map((po, index) => {
          const row = risk.orders.length + index + 2;
          const material = materials.find((m) => m.id === po.material_id);
          const supplier = suppliers.find((s) => s.id === po.supplier_id)?.name ?? po.supplier_id;
          const moved = po.expected_date !== po.due_date;
          return [
            <div key={`${po.id}-l`} className="sg-plan-label sg-plan-label-po" style={{ gridRow: row }}><b>{material?.name ?? po.material_id}</b><span>{supplier}</span></div>,
            moved && <div key={`${po.id}-p`} className="sg-plan-promised" style={{ gridColumn: col(po.due_date), gridRow: row }} title={`Promised ${shortDate(po.due_date)}`} aria-hidden="true" />,
            <div key={`${po.id}-e`} className={`sg-plan-delivery${moved ? " sg-plan-moved" : ""}`} style={{ gridColumn: col(po.expected_date), gridRow: row }}
              role="img" aria-label={`${supplier} delivery of ${material?.name ?? po.material_id}: expected ${shortDate(po.expected_date)}${moved ? `, promised ${shortDate(po.due_date)}` : ""}`} />,
          ];
        })}
      </div>
      <figcaption className="sg-plan-key">
        <span><i className="sg-key-bar" /> {labels.production}</span>
        <span><i className="sg-key-bar sg-key-late" /> {labels.pastDue}</span>
        <span><i className="sg-key-due" /> {labels.due}</span>
        <span><i className="sg-key-delivery" /> {labels.delivery}</span>
        {stall && <span><i className="sg-key-stall" /> {labels.stalls}</span>}
        <span className="sg-illustrative">{labels.computed}</span>
      </figcaption>
    </figure>
  );
}

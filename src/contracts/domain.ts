// FROZEN after M0. Factory data model, risk output and recovery options.
import type { IsoDate, MaterialId, OrderId, Role, SupplierId, Unit, EventType } from "./event";

export interface Material {
  id: MaterialId;
  name: string;
  aliases: string[];
  unit: Unit;
  on_hand: number;
}

export interface Order {
  id: OrderId;
  product: string;
  quantity: number;
  due_date: IsoDate;
  material_id: MaterialId;
  material_required: number;
  production_days: number;
  /** Additional inputs required in parallel with the primary material. */
  components?: { material_id: MaterialId; quantity: number }[];
  project?: string;
  production_batch?: string;
  bay?: string;
}

export interface Supplier {
  id: SupplierId;
  name: string;
  aliases: string[];
  verified: boolean;
  /** Illustrative only. */
  lead_time_days?: number;
  max_supply?: number;
  price_delta_pct?: number;
  materials?: MaterialId[];
}

export interface PurchaseOrder {
  id: string;
  supplier_id: SupplierId;
  material_id: MaterialId;
  quantity: number;
  /** Original promised date. */
  due_date: IsoDate;
  /** Current expected date after any delays. */
  expected_date: IsoDate;
  status: "open" | "received" | "cancelled";
}

/** How on-hand/incoming material is reserved across orders. Changed only by an approved recovery option. */
export interface ProductionPlan {
  /** pro_rata: each order reserves a share proportional to its need. priority: fill orders in sequence order. */
  allocation: "pro_rata" | "priority";
  /** Orders moved to the back of the line (rescheduled). */
  deferred_order_ids: OrderId[];
}

export interface FactoryState {
  materials: Material[];
  orders: Order[];
  suppliers: Supplier[];
  purchase_orders: PurchaseOrder[];
  plan: ProductionPlan;
}

export type OrderStatus = "on_track" | "at_risk";

export interface OrderRisk {
  order_id: OrderId;
  due_date: IsoDate;
  projected_start: IsoDate | null;
  projected_finish: IsoDate | null;
  status: OrderStatus;
  late_by_days: number;
  /** Plain-words reason, e.g. "Waiting for 80 aluminium sheets due 3 Dec". */
  reason: string;
}

export interface MaterialPosition {
  material_id: MaterialId;
  on_hand: number;
  required_open_orders: number;
  incoming_in_time: number;
  incoming_late: number;
  /** max(0, required − (on_hand + incoming_in_time)) */
  shortfall: number;
}

export interface RiskResult {
  as_of: IsoDate;
  materials: MaterialPosition[];
  orders: OrderRisk[];
  at_risk_order_ids: OrderId[];
  /** Earliest date production actually stalls for lack of material, null if never. */
  first_impact_date: IsoDate | null;
  /** Days between as_of and first_impact_date; drives the "Warned N days before" card. */
  warning_lead_days: number | null;
}

export type RecoveryKind = "alternative_supplier" | "reschedule";

export interface RecoveryOption {
  id: "A" | "B";
  kind: RecoveryKind;
  title: string;
  /** ≤ 35 words, safe to speak. */
  spoken_summary: string;
  assumptions: string[];
  unverified_supplier: boolean;
  /** Engine output on the modified scenario. Never from the LLM. */
  result: RiskResult;
  resolves_order_ids: OrderId[];
  status: "proposed" | "approved" | "rejected";
}

export interface Decision {
  id: string;
  timestamp: string;
  option_id: RecoveryOption["id"];
  outcome: "approved" | "rejected";
  role: Role;
  /** Nothing is ever sent externally; this is a log entry only. */
  note: string;
}

/** Which event types each role may submit. */
export const ROLE_PERMISSIONS: Record<Role, EventType[]> = {
  owner: ["stock_received", "stock_shortage", "material_used", "supplier_delay", "query", "confirmation"],
  staff: ["stock_received", "stock_shortage", "query", "confirmation"],
  production: ["material_used", "query", "confirmation"],
};
export const ROLE_DENIED_MESSAGE = "That update needs the owner. Switch role or ask them.";

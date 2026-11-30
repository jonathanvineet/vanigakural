import { z } from "zod";
import { ExtractedEventSchema, ROLE_PERMISSIONS, type ExtractedEvent, type FactoryState, type RecoveryOption, type RiskResult } from "@/contracts";
import { CONFIG } from "@/config";
import { todayIso } from "@/data/clock";

export const fieldRole = z.enum(["staff", "production"]);
export const note = z.string().trim().min(1).max(1000);
export const optionalNote = note.nullable();
export const submission = z.object({
  id: z.uuid(), raw: note, edited: optionalNote, source: z.enum(["typed", "wispr", "parakeet", "browser"]),
  action: z.enum(["confirmed", "review", "discarded"]),
  quantity: z.number().finite().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
});
export type Submission = z.infer<typeof submission>;
export type Actor = { id: string; name: string; role: "owner" | z.infer<typeof fieldRole> };
export type Outcome = "saved" | "review" | "discarded" | "applied" | "dismissed";
export type Entry = Submission & {
  actor: Actor; at: string; outcome: Outcome; event: ExtractedEvent;
  resolution?: { by: string; at: string; reason: string; corrected: string | null; applied: ExtractedEvent | null };
};
export type AuditDecision = { id: string; by: string; at: string; text: string; outcome: "approved" | "rejected"; reportId?: string };
export type ControllerView = {
  state: FactoryState; risk: RiskResult; options: RecoveryOption[];
  entries: Entry[]; decisions: AuditDecision[]; devices: Actor[]; revision: number;
};

export const command = z.discriminatedUnion("task", [
  z.object({ task: z.literal("login"), key: z.string().min(1).max(512) }),
  z.object({ task: z.literal("invite"), name: z.string().trim().min(1).max(60), role: fieldRole }),
  z.object({ task: z.literal("join"), code: z.string().regex(/^[a-f0-9]{48}$/) }),
  z.object({ task: z.literal("revoke"), id: z.uuid() }),
  z.object({ task: z.literal("send"), actorId: z.union([z.uuid(), z.literal("controller")]), update: submission }),
  z.object({ task: z.literal("review"), id: z.uuid(), corrected: optionalNote, reason: note, apply: z.boolean() }),
  z.object({ task: z.literal("decide"), id: z.enum(["A", "B"]), approve: z.boolean(), revision: z.number().int().nonnegative() }),
]);

export function canApply(event: ExtractedEvent, role: Actor["role"], state: FactoryState) {
  if (event.confidence < CONFIG.lowConfidenceThreshold || event.needs_clarification.length) return false;
  if (!ROLE_PERMISSIONS[role].includes(event.event_type)) return false;
  if ((event.supplier && !state.suppliers.some((item) => item.id === event.supplier)) ||
      (event.order_id && !state.orders.some((item) => item.id === event.order_id))) return false;
  if (event.event_type === "supplier_delay") return Boolean((event.material || event.supplier) && (event.date || event.delay_days != null));
  if (!["stock_received", "stock_shortage", "material_used"].includes(event.event_type)) return false;
  if (role !== "owner" && event.date && event.date > todayIso()) return false;
  return Boolean(event.quantity && event.unit && state.materials.some((item) => item.id === event.material && item.unit === event.unit));
}

export function correctedEvent(event: ExtractedEvent, quantity: number | null) {
  return ExtractedEventSchema.parse(quantity == null ? event : { ...event, quantity });
}

// FROZEN after M0. Changing this file needs both people + a line in DECISIONS.md.
import { z } from "zod";

export const EVENT_TYPES = [
  "stock_received",
  "stock_shortage",
  "material_used",
  "supplier_delay",
  "query",
  "confirmation",
  "unknown",
] as const;
export const MATERIAL_IDS = ["aluminium_sheet", "m6_rivet"] as const;
export const SUPPLIER_IDS = ["kumar_traders", "chennai_metal_mart"] as const;
export const ORDER_IDS = ["ORD-104", "ORD-107"] as const;
export const UNITS = ["units", "sheets"] as const;
export const LANGUAGES = ["en", "ta", "hi", "mixed"] as const;
export const CONFIRMATIONS = ["yes", "no", "correction"] as const;

export type EventType = (typeof EVENT_TYPES)[number];
export type MaterialId = (typeof MATERIAL_IDS)[number];
export type SupplierId = (typeof SUPPLIER_IDS)[number];
export type OrderId = (typeof ORDER_IDS)[number];
export type Unit = (typeof UNITS)[number];
export type Language = (typeof LANGUAGES)[number];
export type ConfirmationValue = (typeof CONFIRMATIONS)[number];

/** YYYY-MM-DD, calendar date in Asia/Kolkata. */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
export type IsoDate = z.infer<typeof IsoDate>;

/** What the extractor (LLM or local) returns. It never contains computed risk. */
export const ExtractedEventSchema = z.object({
  event_type: z.enum(EVENT_TYPES),
  material: z.enum(MATERIAL_IDS).nullable(),
  quantity: z.number().nonnegative().nullable(),
  unit: z.enum(UNITS).nullable(),
  supplier: z.enum(SUPPLIER_IDS).nullable(),
  order_id: z.enum(ORDER_IDS).nullable(),
  date: IsoDate.nullable(),
  delay_days: z.number().int().nullable(),
  confirmation: z.enum(CONFIRMATIONS).nullable(),
  language_detected: z.enum(LANGUAGES),
  confidence: z.number().min(0).max(1),
  needs_clarification: z.array(z.string()),
});
export type ExtractedEvent = z.infer<typeof ExtractedEventSchema>;

export const STT_ENGINES = ["wispr", "browser", "typed", "scripted"] as const;
export type SttEngine = (typeof STT_ENGINES)[number];

export const EVENT_SOURCES = ["voice", "typed", "demo"] as const;
export type EventSource = (typeof EVENT_SOURCES)[number];

export const ROLES = ["owner", "staff", "production"] as const;
export type Role = (typeof ROLES)[number];

export const CONFIRMATION_OUTCOMES = ["confirmed", "rejected", "corrected", "not_required", "pending"] as const;
export type ConfirmationOutcome = (typeof CONFIRMATION_OUTCOMES)[number];

/** One row in the event log. raw_transcript is never altered after capture. */
export const LoggedEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(), // ISO datetime
  role: z.enum(ROLES),
  raw_transcript: z.string(),
  edited_transcript: z.string().nullable(),
  extracted: ExtractedEventSchema,
  extractor: z.enum(["llm", "local", "scripted"]),
  confirmation_outcome: z.enum(CONFIRMATION_OUTCOMES),
  /** Values actually persisted. null unless confirmation_outcome is confirmed/corrected/not_required. */
  final_values: ExtractedEventSchema.nullable(),
  source: z.enum(EVENT_SOURCES),
  stt_engine: z.enum(STT_ENGINES),
  wispr_id: z.string().nullable(),
  stt_latency_ms: z.number().nullable(),
  detected_language: z.string().nullable(),
});
export type LoggedEvent = z.infer<typeof LoggedEventSchema>;

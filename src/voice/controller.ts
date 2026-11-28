// VoiceSession state machine. Framework-agnostic; useVoiceSession() wraps it for React.
// IDLE → LISTENING → TRANSCRIBING → EXTRACTING → CONFIRMING → SAVED | REJECTED | ERROR
// Rule: stock/usage quantities are applied ONLY via confirm() (or a spoken "yes"/correction).
import type {
  ExtractedEvent, LoggedEvent, PendingEvent, Role, SttEngine, Transcript, VoiceError, VoiceState,
} from "@/contracts";
import { ROLE_DENIED_MESSAGE, ROLE_PERMISSIONS } from "@/contracts";
import { CONFIG } from "@/config";
import type { AppStore } from "@/data/store";
import { newId } from "@/data/store";
import { todayIso } from "@/data/clock";
import { extractLocal } from "@/nlu/extractLocal";
import { readback } from "@/nlu/readback";
import { numberToWords } from "@/nlu/numbers";
import { matchingPos, ApplyError, spokenDate } from "@/engine";
import { answerQuery, riskSummary } from "@/engine/answers";

export type Extractor = (text: string) => Promise<{ event: ExtractedEvent; extractor: LoggedEvent["extractor"] }>;
export const localExtractor: Extractor = async (text) => ({ event: extractLocal(text), extractor: "local" });

export interface TranscriptMeta {
  engine: SttEngine;
  latency_ms?: number | null;
  detected_language?: string | null;
  wispr_id?: string | null;
}

export interface ControllerSnapshot {
  state: VoiceState;
  role: Role;
  level: number;
  tooQuiet: boolean;
  transcript: Transcript | null;
  pending: PendingEvent | null;
  reply: string | null;
  notice: string | null;
  error: VoiceError | null;
  unsentInput: string | null;
  /** What a "yes"/"no" will answer next. Exposed for the UI/demo player. */
  awaiting: "confirm_event" | "offer_recovery" | "choose_option" | null;
}

const STOCK = new Set(["stock_received", "stock_shortage", "material_used"]);
const LOW_CONF_REPLY = "I didn't catch that. Please say the quantity again.";

export class VoiceController {
  private snap: ControllerSnapshot;
  private listeners = new Set<() => void>();
  private pendingEventId: string | null = null;
  private corrected = false;
  private revision = 0;

  constructor(private store: AppStore, private extract: Extractor = localExtractor, role: Role = "owner") {
    this.snap = {
      state: "IDLE", role, level: 0, tooQuiet: false, transcript: null, pending: null, reply: null,
      notice: null, error: null, unsentInput: null, awaiting: null,
    };
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.snap;
  private set(p: Partial<ControllerSnapshot>) { this.snap = { ...this.snap, ...p }; this.listeners.forEach((l) => l()); }

  setRole(role: Role) {
    if (role === this.snap.role) return;
    if (this.pendingEventId) this.reject();
    this.revision++;
    this.set({ role, awaiting: null, state: "IDLE", error: null, notice: null, unsentInput: null });
  }

  reset() {
    this.revision++;
    this.pendingEventId = null;
    this.corrected = false;
    this.set({ state: "IDLE", transcript: null, pending: null, awaiting: null, reply: null,
      notice: null, error: null, unsentInput: null, level: 0, tooQuiet: false });
  }
  setLevel(level: number, tooQuiet: boolean) { this.set({ level, tooQuiet }); }
  setState(state: VoiceState, extra: Partial<ControllerSnapshot> = {}) { this.set({ state, ...extra }); }
  setNotice(notice: string | null) { this.set({ notice }); }

  /** Entry point for every input: voice transcript, typed text, demo script. */
  async submit(text: string, meta: TranscriptMeta, original: Transcript | null = null) {
    const request = ++this.revision;
    const transcript: Transcript = {
      raw_text: original?.raw_text ?? text, edited_text: original ? text : null, engine: meta.engine, latency_ms: meta.latency_ms ?? null,
      detected_language: meta.detected_language ?? null, wispr_id: meta.wispr_id ?? null,
    };
    this.set({ transcript, state: "EXTRACTING", error: null, unsentInput: text });

    let event: ExtractedEvent, extractor: LoggedEvent["extractor"];
    try {
      ({ event, extractor } = await (meta.engine === "scripted" ? localExtractor : this.extract)(text));
    } catch {
      // Extraction failed: fall back to the local extractor; never lose input.
      ({ event, extractor } = await localExtractor(text));
      if (request !== this.revision) return;
      this.set({ notice: "Online extraction failed, used offline extractor." });
    }
    if (request !== this.revision) return;
    if (meta.engine === "scripted") extractor = "scripted";

    const source: LoggedEvent["source"] = meta.engine === "scripted" ? "demo" : meta.engine === "typed" ? "typed" : "voice";
    const log: LoggedEvent = {
      id: newId("evt"), timestamp: new Date().toISOString(), role: this.snap.role,
      raw_transcript: transcript.raw_text, edited_transcript: transcript.edited_text, extracted: event, extractor,
      confirmation_outcome: "pending", final_values: null, source,
      stt_engine: meta.engine, wispr_id: transcript.wispr_id, stt_latency_ms: transcript.latency_ms,
      detected_language: transcript.detected_language ?? event.language_detected,
    };

    // 1. Answers to an open question take priority.
    if (this.snap.awaiting === "confirm_event" && this.snap.pending) {
      if (event.event_type === "confirmation" || (event.quantity != null && event.event_type === "unknown")) {
        this.logAux(log, "not_required");
        if (event.confirmation === "yes") return this.confirm();
        if (event.confirmation === "no") return this.reject();
        if (event.quantity != null) return this.applyCorrection(event.quantity);
      }
    }
    if (this.snap.awaiting === "offer_recovery" && event.event_type === "confirmation") {
      this.logAux(log, "not_required");
      if (event.confirmation === "yes") return this.readOptions();
      return this.done("SAVED", "Okay. Ask me any time for recovery options.");
    }
    if (this.snap.awaiting === "choose_option") {
      const m = text.toLowerCase().match(/\b(?:option\s*)?([ab])\b/);
      if (m && text.split(/\s+/).length <= 4) {
        this.logAux(log, "not_required");
        return this.approveOption(m[1].toUpperCase() as "A" | "B");
      }
    }

    // A new update supersedes an unanswered readback: it is never saved.
    if (this.pendingEventId) {
      this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected", final_values: null });
      this.pendingEventId = null;
      this.set({ pending: null, awaiting: null });
    }

    // 2. Role check.
    if (!["query", "confirmation", "unknown"].includes(event.event_type) && !ROLE_PERMISSIONS[this.snap.role].includes(event.event_type)) {
      this.logAux(log, "rejected");
      return this.fail("role_denied", ROLE_DENIED_MESSAGE, false);
    }

    // 3. Low confidence / garbled.
    if (event.event_type === "unknown" || event.event_type === "confirmation" || event.confidence < CONFIG.lowConfidenceThreshold) {
      this.logAux(log, "rejected");
      return this.fail("low_confidence", LOW_CONF_REPLY, true);
    }

    // 4. Route.
    const state = this.store.state;
    if (event.event_type === "query") {
      this.logAux(log, "not_required");
      return this.done("SAVED", answerQuery(text, state, this.store.risk()));
    }

    if (event.event_type === "supplier_delay") {
      if ((!event.date && event.delay_days == null) || event.needs_clarification.includes("delay")) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", "How many days late is the delivery?", true);
      }
      if (event.needs_clarification.some((field) => ["material", "supplier"].includes(field))) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", "Please repeat the supplier and material names.", true);
      }
      const pos = matchingPos(state, event);
      if (pos.length !== 1) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", "Which supplier order is late? Please say the supplier name.", true);
      }
      // Fill the resolved PO identity so the saved values are explicit.
      const final: ExtractedEvent = { ...event, supplier: pos[0].supplier_id, material: pos[0].material_id };
      this.store.logEvent(log);
      this.store.commitConfirmed(log.id, final, "not_required");
      const risk = this.store.risk();
      const po = this.store.state.purchase_orders.find((p) => p.id === pos[0].id)!;
      const supplier = this.store.state.suppliers.find((s) => s.id === po.supplier_id)!.name;
      if (risk.at_risk_order_ids.length === 0) {
        return this.done("SAVED", `${supplier} delivery moved to ${spokenDate(po.expected_date)}. No orders are at risk.`);
      }
      return this.done("SAVED", `${riskSummary(this.store.state, risk)} Want recovery options?`, "offer_recovery");
    }

    if (STOCK.has(event.event_type)) {
      if (event.quantity == null || !event.material) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", "Please repeat the material name and quantity.", true);
      }
      if (event.event_type === "stock_received" && event.date && event.date > todayIso() && matchingPos(state, event).length !== 1) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", "Please identify one open purchase order by naming the supplier and material.", true);
      }
      this.store.logEvent(log);
      this.pendingEventId = log.id;
      this.corrected = false;
      const pending: PendingEvent = { event, readback: readback(event, state, todayIso()), requires_confirmation: true };
      return this.set({ state: "CONFIRMING", pending, reply: pending.readback, awaiting: "confirm_event", unsentInput: null });
    }

    this.logAux(log, "rejected");
    return this.fail("low_confidence", LOW_CONF_REPLY, true);
  }

  confirm() {
    const p = this.snap.pending;
    if (!p || !this.pendingEventId || !ROLE_PERMISSIONS[this.snap.role].includes(p.event.event_type)) return;
    try {
      const final = p.event.event_type === "stock_received" && p.event.date && p.event.date > todayIso()
        ? { ...p.event, supplier: matchingPos(this.store.state, p.event)[0]?.supplier_id ?? p.event.supplier }
        : p.event;
      this.store.commitConfirmed(this.pendingEventId, final, this.corrected ? "corrected" : "confirmed");
    } catch (e) {
      const msg = e instanceof ApplyError && p.event.event_type === "stock_received" && p.event.date && p.event.date > todayIso()
        ? "Please identify the open purchase order by naming its supplier and material."
        : "That update could not be saved.";
      this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected" });
      this.pendingEventId = null;
      return this.fail("low_confidence", msg, true, { pending: null, awaiting: null });
    }
    const mat = this.store.state.materials.find((m) => m.id === p.event.material);
    this.pendingEventId = null;
    const isFuture = p.event.date && p.event.date > todayIso();
    const risk = this.store.risk();
    const riskNote = risk.at_risk_order_ids.length ? ` ${riskSummary(this.store.state, risk)}` : "";
    const reply = isFuture || !mat ? `Saved.${riskNote}` : `Saved. ${mat.name} stock is now ${numberToWords(mat.on_hand)}.${riskNote}`;
    this.set({ pending: null });
    this.done("SAVED", reply);
  }

  reject() {
    if (this.pendingEventId) this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected", final_values: null });
    this.pendingEventId = null;
    this.set({ pending: null });
    this.done("REJECTED", "Okay, not saved.");
  }

  /** "no, one fifty" or a typed corrected quantity. Re-reads; still needs a yes. */
  correct(text: string) {
    const e = extractLocal(text);
    if (e.quantity == null) return this.fail("low_confidence", LOW_CONF_REPLY, true, { unsentInput: text });
    this.applyCorrection(e.quantity);
  }

  private applyCorrection(quantity: number) {
    const p = this.snap.pending;
    if (!p) return;
    const event = { ...p.event, quantity, confirmation: "correction" as const };
    this.corrected = true;
    const pending: PendingEvent = { event, readback: readback(event, this.store.state, todayIso()), requires_confirmation: true };
    this.set({ state: "CONFIRMING", pending, reply: pending.readback, awaiting: "confirm_event" });
  }

  editTranscript(text: string) {
    const t = this.snap.transcript;
    this.set({ transcript: t ? { ...t, edited_text: text } : null, unsentInput: text });
  }

  /** Re-run the pipeline on the edited/unsent text. The edit is logged, the raw transcript is kept. */
  async resubmitEdited() {
    const t = this.snap.transcript;
    const text = t?.edited_text ?? this.snap.unsentInput;
    if (!text) return;
    if (t) await this.submit(text, this.transcriptMeta(t), t);
    else await this.typeInstead(text);
  }

  typeInstead(text: string) { return this.submit(text, { engine: "typed" }); }

  retry() {
    const transcript = this.snap.transcript;
    const text = this.snap.unsentInput ?? transcript?.edited_text ?? transcript?.raw_text;
    if (!text) return this.set({ state: "IDLE", error: null });
    return transcript ? this.submit(text, this.transcriptMeta(transcript), transcript.edited_text !== null ? transcript : null) : this.typeInstead(text);
  }

  private transcriptMeta(t: Transcript): TranscriptMeta {
    return { engine: t.engine, wispr_id: t.wispr_id, latency_ms: t.latency_ms, detected_language: t.detected_language };
  }

  readOptions() {
    const opts = this.store.recoveryOptions();
    if (!opts.length) return this.done("SAVED", this.store.risk().at_risk_order_ids.length
      ? "No recovery options are available for this risk." : "No recovery needed. All orders are on time.");
    const text = opts.map((o) => o.spoken_summary).join(" ") + " Say A or B, or tap to approve.";
    this.set({ awaiting: "choose_option" });
    return this.done("SAVED", text, "choose_option");
  }

  approveOption(id: "A" | "B") {
    if (this.snap.role !== "owner") return this.fail("role_denied", ROLE_DENIED_MESSAGE, false);
    try {
      this.store.decide(id, "approved", this.snap.role);
    } catch {
      return this.fail("low_confidence", `Option ${id} is not available.`, false);
    }
    const risk = this.store.risk();
    const summary = risk.at_risk_order_ids.length ? riskSummary(this.store.state, risk) : "All orders now finish on time.";
    this.done("SAVED", `Option ${id} approved and logged. Nothing was sent. ${summary}`);
  }

  rejectOption(id: "A" | "B") {
    if (this.snap.role !== "owner") return this.fail("role_denied", ROLE_DENIED_MESSAGE, false);
    try { this.store.decide(id, "rejected", this.snap.role); } catch { /* option gone */ }
    this.done("SAVED", `Option ${id} rejected.`, this.store.recoveryOptions().length ? "choose_option" : null);
  }

  private logAux(log: LoggedEvent, outcome: LoggedEvent["confirmation_outcome"]) {
    this.store.logEvent({ ...log, confirmation_outcome: outcome });
  }

  private done(state: VoiceState, reply: string, awaiting: ControllerSnapshot["awaiting"] = null) {
    this.set({ state, reply, awaiting, error: null, unsentInput: null });
  }

  private fail(code: VoiceError["code"], message: string, retryable: boolean, extra: Partial<ControllerSnapshot> = {}) {
    this.set({ state: "ERROR", reply: message, error: { code, message, retryable }, ...extra });
  }
}

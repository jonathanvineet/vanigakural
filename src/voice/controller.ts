// VoiceSession state machine. Framework-agnostic; useVoiceSession() wraps it for React.
// IDLE → LISTENING → TRANSCRIBING → EXTRACTING → CONFIRMING → SAVED | REJECTED | ERROR
// Rule: stock/usage quantities are applied ONLY via confirm() (or a spoken "yes"/correction).
import type {
  ExtractedEvent, FactoryState, LoggedEvent, PendingEvent, Role, SttEngine, Transcript, VoiceError, VoiceState,
} from "@/contracts";
import { ROLE_DENIED_MESSAGE, ROLE_PERMISSIONS } from "@/contracts";
import { CONFIG } from "@/config";
import type { AppStore } from "@/data/store";
import { newId } from "@/data/store";
import { todayIso } from "@/data/clock";
import { extractLocal, NON_KG_WEIGHT, STOCK_QUESTION } from "@/nlu/extractLocal";
import { factoryDictionary } from "@/nlu/catalog";
import { findNumbers, numberToWords, tokenize } from "@/nlu/numbers";
import type { ReplyLanguage } from "./languages";
import { localDate, localizedOptions, localizedReadback, localizedRisk, materialName, phrase, supplierName } from "./replies";
import { matchingPos, ApplyError, spokenDate } from "@/engine";
import { answerQuery } from "@/engine/answers";

export type Extractor = (text: string, state?: FactoryState) => Promise<{ event: ExtractedEvent; extractor: LoggedEvent["extractor"] }>;
export const localExtractor: Extractor = async (text, state) => ({ event: extractLocal(text, todayIso(), state), extractor: "local" });

export interface TranscriptMeta {
  engine: SttEngine;
  latency_ms?: number | null;
  detected_language?: string | null;
  wispr_id?: string | null;
  onUsableSpeech?: (text: string, detectedLanguage?: string | null) => void;
}

export interface ControllerSnapshot {
  replyLanguage: ReplyLanguage;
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

export class VoiceController {
  private snap: ControllerSnapshot;
  private listeners = new Set<() => void>();
  private pendingEventId: string | null = null;
  private corrected = false;
  private pendingSpeech: (() => void) | null = null;
  private revision = 0;

  constructor(private store: AppStore, private extract: Extractor = localExtractor, role: Role = "owner") {
    this.snap = {
      state: "IDLE", role, replyLanguage: "en", level: 0, tooQuiet: false, transcript: null, pending: null, reply: null,
      notice: null, error: null, unsentInput: null, awaiting: null,
    };
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.snap;
  speechDictionary = () => factoryDictionary(this.store.state);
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
    this.pendingSpeech = null;
    this.corrected = false;
    this.set({ state: "IDLE", transcript: null, pending: null, awaiting: null, reply: null,
      notice: null, error: null, unsentInput: null, level: 0, tooQuiet: false });
  }
  setLevel(level: number, tooQuiet: boolean) { this.set({ level, tooQuiet }); }
  setState(state: VoiceState, extra: Partial<ControllerSnapshot> = {}) { this.set({ state, ...extra }); }
  setNotice(notice: string | null) { this.set({ notice }); }

  setReplyLanguage(language: ReplyLanguage) {
    if (language === this.snap.replyLanguage) return;
    const pending = this.snap.pending;
    if (pending) {
      const readback = localizedReadback(language, pending.event, this.store.state, todayIso());
      this.set({ replyLanguage: language, pending: { ...pending, readback }, reply: readback });
    } else this.set({ replyLanguage: language, reply: null });
  }

  private say(en: string, ta: string, hi: string) {
    return phrase(this.snap.replyLanguage, en, ta, hi);
  }

  private riskReply() {
    return localizedRisk(this.snap.replyLanguage, this.store.state, this.store.risk());
  }

  private roleDenied() {
    return this.say(ROLE_DENIED_MESSAGE, "இந்தப் பதிவுக்கு உரிமையாளர் தேவை. பங்கை மாற்றவும் அல்லது அவரிடம் கேட்கவும்.",
      "इस अपडेट के लिए मालिक की ज़रूरत है। भूमिका बदलें या उनसे पूछें।");
  }

  private repeatNames() {
    return this.say("Please repeat the supplier and material names.", "சப்ளையர் மற்றும் பொருளின் பெயரை மீண்டும் சொல்லவும்.",
      "कृपया सप्लायर और सामान का नाम दोबारा बताएँ।");
  }

  private identifyPo() {
    return this.say("Please identify one open purchase order by naming the supplier and material.",
      "சப்ளையர் மற்றும் பொருளின் பெயரைச் சொல்லி ஒரு திறந்த ஆர்டரைக் குறிப்பிடவும்.",
      "सप्लायर और सामान का नाम बताकर एक खुला ऑर्डर चुनें।");
  }

  private unclearReply() {
    return this.say("I didn't catch that. Please say the quantity again.", "புரியவில்லை. அளவை மீண்டும் சொல்லவும்.", "समझ नहीं आया। कृपया मात्रा दोबारा बताएँ।");
  }

  /** Entry point for every input: voice transcript, typed text, demo script. */
  async submit(text: string, meta: TranscriptMeta, original: Transcript | null = null) {
    const request = ++this.revision;
    const transcript: Transcript = {
      raw_text: original?.raw_text ?? text, edited_text: original ? text : null, engine: meta.engine, latency_ms: meta.latency_ms ?? null,
      detected_language: meta.detected_language ?? null, wispr_id: meta.wispr_id ?? null,
    };
    this.set({ transcript, state: "EXTRACTING", error: null, unsentInput: text });

    let event: ExtractedEvent, extractor: LoggedEvent["extractor"];
    const factory = this.store.state;
    try {
      ({ event, extractor } = await (meta.engine === "scripted" ? localExtractor : this.extract)(text, factory));
    } catch {
      // Extraction failed: fall back to the local extractor; never lose input.
      ({ event, extractor } = await localExtractor(text, factory));
      if (request !== this.revision) return;
      this.set({ notice: "Online extraction failed, used offline extractor." });
    }
    if (request !== this.revision) return;
    const observeSpeech = !original && (meta.engine === "wispr" || meta.engine === "parakeet" || meta.engine === "browser") &&
      meta.onUsableSpeech && event.confidence >= 0.9 && event.needs_clarification.length === 0
      ? () => meta.onUsableSpeech?.(text, meta.detected_language) : null;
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
      // Confirmation is local and explicit, including when the preceding event came from an LLM.
      const local = extractLocal(text);
      const tokens = tokenize(text);
      const spans = findNumbers(tokens);
      const bareQuantity = spans.length === 1 && spans[0].end === tokens.length && spans[0].start === 0 ? spans[0].value : null;
      if (local.event_type === "confirmation" || bareQuantity != null) {
        this.logAux({ ...log, extracted: local, extractor: meta.engine === "scripted" ? "scripted" : "local" }, "not_required");
        if (local.confirmation === "yes") return this.confirm();
        if (local.confirmation === "no") return this.reject();
        const quantity = local.confirmation === "correction" ? local.quantity : bareQuantity;
        if (quantity != null) return this.applyCorrection(quantity);
      }
    }
    const answer = this.snap.awaiting === "offer_recovery" ? extractLocal(text).confirmation : null;
    if (answer === "yes" || answer === "no") {
      this.logAux(log, "not_required");
      if (answer === "yes") return this.readOptions();
      return this.done("SAVED", this.say("Okay. Ask me any time for recovery options.", "சரி. தீர்வுகளை எப்போது வேண்டுமானாலும் கேட்கலாம்.", "ठीक है। विकल्प बाद में भी देख सकते हैं।"));
    }
    if (this.snap.awaiting === "choose_option") {
      const m = text.trim().toLowerCase().match(/^(?:(?:option|விருப்பம்|வழி|विकल्प|ऑप्शन)\s*)?(a|b|ஏ|பி|ए|बी)[.!।]?$/u);
      if (m) {
        this.logAux(log, "not_required");
        return this.approveOption(["a", "ஏ", "ए"].includes(m[1]) ? "A" : "B");
      }
    }

    // A new update supersedes an unanswered readback: it is never saved.
    if (this.pendingEventId) {
      this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected", final_values: null });
      this.pendingEventId = null;
      this.pendingSpeech = null;
      this.set({ pending: null, awaiting: null });
    }

    // 2. Role check.
    if (!["query", "confirmation", "unknown"].includes(event.event_type) && !ROLE_PERMISSIONS[this.snap.role].includes(event.event_type)) {
      this.logAux(log, "rejected");
      return this.fail("role_denied", this.roleDenied(), false);
    }

    // 3. Reject unconverted weight units before showing a stock confirmation.
    const inventoryMaterial = factory.materials.find((item) => item.id === event.material);
    if ((event.material && !inventoryMaterial) || (event.supplier && !factory.suppliers.some((item) => item.id === event.supplier)) ||
      (event.order_id && !factory.orders.some((item) => item.id === event.order_id))) {
      this.logAux(log, "rejected");
      return this.fail("low_confidence", "That material, supplier or order is outside this workspace.", true);
    }
    if (STOCK.has(event.event_type) && inventoryMaterial?.unit === "kg" &&
      (NON_KG_WEIGHT.test(text.toLowerCase()) || event.unit !== "kg")) {
      this.logAux(log, "rejected");
      return this.fail("low_confidence", this.say("Please give the quantity in kilograms.", "அளவைக் கிலோகிராமில் சொல்லவும்.", "कृपया मात्रा किलोग्राम में बताएँ।"), true);
    }
    // 4. Low confidence / garbled.
    if (event.event_type === "unknown" || event.event_type === "confirmation" || event.confidence < CONFIG.lowConfidenceThreshold) {
      this.logAux(log, "rejected");
      return this.fail("low_confidence", this.unclearReply(), true);
    }

    // 5. Route.
    const state = this.store.state;
    if (event.event_type === "query") {
      this.logAux(log, "not_required");
      observeSpeech?.();
      const lang = this.snap.replyLanguage;
      const mat = event.material && state.materials.find((item) => item.id === event.material);
      if (mat && STOCK_QUESTION.test(text.toLowerCase()) && !/risk|late|ஆபத்த|தாமத|जोखिम|खतरे/.test(text)) {
        const name = materialName(lang, state, mat.id);
        const count = mat.on_hand;
        const unit = mat.unit === "kg" ? this.say(" kilograms of", " கிலோ", " किलो") : "";
        return this.done("SAVED", this.say(
          `We have ${numberToWords(count)}${unit} ${name} on hand.`,
          `கையிருப்பில் ${count}${unit} ${name} உள்ளன.`,
          `स्टॉक में ${count}${unit} ${name} हैं।`,
        ));
      }
      return this.done("SAVED", lang === "en" ? answerQuery(text, state, this.store.risk()) : this.riskReply());
    }

    if (event.event_type === "supplier_delay") {
      if ((!event.date && event.delay_days == null) || event.needs_clarification.includes("delay")) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", this.say("How many days late is the delivery?", "விநியோகம் எத்தனை நாட்கள் தாமதமாகும்?", "डिलीवरी कितने दिन देर से आएगी?"), true);
      }
      if (event.needs_clarification.some((field) => ["material", "supplier"].includes(field))) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", this.repeatNames(), true);
      }
      const pos = matchingPos(state, event);
      if (pos.length !== 1) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", this.say("Which supplier order is late? Please say the supplier name.",
          "எந்த சப்ளையரின் விநியோகம் தாமதம்? சப்ளையரின் பெயரைச் சொல்லவும்.", "किस सप्लायर की डिलीवरी देर से आएगी? कृपया उसका नाम बताएँ।"), true);
      }
      // Fill the resolved PO identity so the saved values are explicit.
      const final: ExtractedEvent = { ...event, supplier: pos[0].supplier_id, material: pos[0].material_id };
      this.store.logEvent(log);
      this.store.commitConfirmed(log.id, final, "not_required");
      observeSpeech?.();
      const risk = this.store.risk();
      const po = this.store.state.purchase_orders.find((p) => p.id === pos[0].id)!;
      const lang = this.snap.replyLanguage;
      const supplier = supplierName(lang, this.store.state, po.supplier_id);
      const eta = localDate(lang, po.expected_date);
      if (risk.at_risk_order_ids.length === 0) {
        return this.done("SAVED", this.say(
          `${supplier} delivery moved to ${spokenDate(po.expected_date)}. No orders are at risk.`,
          `${supplier} விநியோகம் ${eta} அன்று வரும். ${this.riskReply()}`,
          `${supplier} की डिलीवरी अब ${eta} को आएगी। ${this.riskReply()}`,
        ));
      }
      return this.done("SAVED", this.riskReply() + this.say(" Want recovery options?", " தீர்வுகளைப் பார்க்கலாமா?", " क्या आप विकल्प देखना चाहेंगे?"), "offer_recovery");
    }

    if (STOCK.has(event.event_type)) {
      if (event.quantity == null || !inventoryMaterial) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", this.say("Please repeat the material name and quantity.",
          "பொருளின் பெயரையும் அளவையும் மீண்டும் சொல்லவும்.", "कृपया सामान का नाम और मात्रा दोबारा बताएँ।"), true);
      }
      if (event.event_type === "stock_received" && event.date && event.date > todayIso() && matchingPos(state, event).length !== 1) {
        this.logAux(log, "rejected");
        return this.fail("low_confidence", this.identifyPo(), true);
      }
      this.store.logEvent(log);
      this.pendingEventId = log.id;
      this.pendingSpeech = observeSpeech;
      this.corrected = false;
      const pending: PendingEvent = { event, readback: localizedReadback(this.snap.replyLanguage, event, state, todayIso()), requires_confirmation: true };
      return this.set({ state: "CONFIRMING", pending, reply: pending.readback, awaiting: "confirm_event", unsentInput: null });
    }

    this.logAux(log, "rejected");
    return this.fail("low_confidence", this.unclearReply(), true);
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
        ? this.identifyPo()
        : this.say("That update could not be saved.", "இந்தப் பதிவைச் சேமிக்க முடியவில்லை.", "यह अपडेट सहेजा नहीं जा सका।");
      this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected" });
      this.pendingEventId = null;
      this.pendingSpeech = null;
      return this.fail("low_confidence", msg, true, { pending: null, awaiting: null });
    }
    if (!this.corrected) this.pendingSpeech?.();
    this.pendingSpeech = null;
    const mat = this.store.state.materials.find((m) => m.id === p.event.material);
    this.pendingEventId = null;
    const isFuture = p.event.date && p.event.date > todayIso();
    const risk = this.store.risk();
    const riskNote = risk.at_risk_order_ids.length ? ` ${this.riskReply()}` : "";
    const saved = this.say("Saved.", "சேமிக்கப்பட்டது.", "सहेज दिया।");
    const name = mat && materialName(this.snap.replyLanguage, this.store.state, mat.id);
    const unit = mat?.unit === "kg" ? this.say(" kilograms", " கிலோ", " किलो") : "";
    const reply = isFuture || !mat ? saved : saved + this.say(
      ` ${mat.name} stock is now ${numberToWords(mat.on_hand)}${unit}.`,
      ` இப்போது கையிருப்பில் ${mat.on_hand}${unit} ${name} உள்ளன.`,
      ` अब स्टॉक में ${mat.on_hand}${unit} ${name} हैं।`,
    );
    this.set({ pending: null });
    this.done("SAVED", reply + riskNote);
  }

  reject() {
    if (this.pendingEventId) this.store.updateEvent(this.pendingEventId, { confirmation_outcome: "rejected", final_values: null });
    this.pendingEventId = null;
    this.pendingSpeech = null;
    this.set({ pending: null });
    this.done("REJECTED", this.say("Okay, not saved.", "சரி, சேமிக்கவில்லை.", "ठीक है, अपडेट सहेजा नहीं गया।"));
  }

  /** "no, one fifty" or a typed corrected quantity. Re-reads; still needs a yes. */
  correct(text: string) {
    const e = extractLocal(text);
    if (e.quantity == null) return this.fail("low_confidence", this.unclearReply(), true, { unsentInput: text });
    this.applyCorrection(e.quantity);
  }

  private applyCorrection(quantity: number) {
    const p = this.snap.pending;
    if (!p) return;
    const event = { ...p.event, quantity, confirmation: "correction" as const };
    this.corrected = true;
    const pending: PendingEvent = { event, readback: localizedReadback(this.snap.replyLanguage, event, this.store.state, todayIso()), requires_confirmation: true };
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
      ? this.say("No recovery options are available for this risk.", "இந்தப் பிரச்சினைக்குத் தீர்வு கிடைக்கவில்லை.", "इस समस्या के लिए कोई विकल्प उपलब्ध नहीं है।")
      : this.riskReply());
    const text = this.snap.replyLanguage === "en"
      ? opts.map((o) => o.spoken_summary).join(" ") + " Say A or B, or tap to approve."
      : localizedOptions(this.snap.replyLanguage, opts);
    return this.done("SAVED", text, "choose_option");
  }

  approveOption(id: "A" | "B") {
    if (this.snap.role !== "owner") return this.fail("role_denied", this.roleDenied(), false);
    try {
      this.store.decide(id, "approved", this.snap.role);
    } catch {
      return this.fail("low_confidence", this.say(`Option ${id} is not available.`, `விருப்பம் ${id} கிடைக்கவில்லை.`, `विकल्प ${id} उपलब्ध नहीं है।`), false);
    }
    const risk = this.store.risk();
    const summary = risk.at_risk_order_ids.length || this.snap.replyLanguage !== "en" ? this.riskReply() : "All orders now finish on time.";
    this.done("SAVED", this.say(
      `Option ${id} approved and logged. Nothing was sent. `,
      `விருப்பம் ${id} பதிவு செய்யப்பட்டது. சப்ளையருக்கு எதுவும் அனுப்பப்படவில்லை. `,
      `विकल्प ${id} दर्ज हुआ। सप्लायर को कुछ नहीं भेजा गया। `,
    ) + summary);
  }

  rejectOption(id: "A" | "B") {
    if (this.snap.role !== "owner") return this.fail("role_denied", this.roleDenied(), false);
    try { this.store.decide(id, "rejected", this.snap.role); } catch { /* option gone */ }
    this.done("SAVED", this.say(`Option ${id} rejected.`, `விருப்பம் ${id} நிராகரிக்கப்பட்டது.`, `विकल्प ${id} अस्वीकार किया गया।`),
      this.store.recoveryOptions().length ? "choose_option" : null);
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

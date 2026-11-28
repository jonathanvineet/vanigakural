// Deterministic local extractor: regex + number words + fuzzy match. Works offline.
// Used when the LLM/network fails and for the scripted demo. Never computes risk.
import type { ExtractedEvent, EventType, Language, OrderId } from "@/contracts";
import { findNumbers, tokenize, type NumberSpan } from "./numbers";
import { bestMatch, isConfident } from "./fuzzy";
import { MATERIAL_CATALOG, ORDER_CATALOG, SUPPLIER_CATALOG } from "./catalog";
import { resolveDate } from "./dates";
import { todayIso } from "@/data/clock";
import { createSeed } from "@/data/seed";

const YES = new Set(["yes", "yeah", "yep", "yup", "ok", "okay", "haan", "han", "ha", "haa", "ji", "sari", "seri", "aama", "aamaa", "aam", "correct", "save", "confirm", "sure", "ஆமா", "ஆம்", "சரி", "हाँ", "हां"]);
const NO = new Set(["no", "nope", "nahi", "nahin", "na", "illa", "illai", "vendam", "venam", "cancel", "wrong", "இல்லை", "வேண்டாம்", "नहीं"]);

const KW: Record<Exclude<EventType, "confirmation" | "unknown">, RegExp> = {
  supplier_delay: /\b(late|delay|delayed|behind|der|deri|thamadham|postpone|postponed)\b|தாமதம்|देर/,
  stock_shortage: /\b(missing|short|shortage|less|kam|kami|kammi|kuraivu|kuraiva)\b|குறைவு|कम/,
  material_used: /\b(used|use|consumed|utilised|utilized|istemal|lagaya|lagaye|payanpaduthinom)\b|इस्तेमाल/,
  stock_received: /\b(received|receive|arrived|arrive|came|come|got|delivered|delivery|aaya|aaye|aayi|aayenge|aayega|aa|varum|vandhuchu|vanthuchu|vanthathu|vandhathu)\b|வரும்|வந்தது|வந்துச்சு|आया|आए|आएंगे/,
  query: /^(which|what|how|when|is|are|do|does|kitna|kitne|kaun|enna|evlo|evvalavu|yenna)\b|\?$/,
};

const STOPWORDS = new Set(["the", "from", "for", "and", "only", "will", "be", "is", "are", "of", "to", "by", "we", "our", "this", "that", "with", "in", "on", "at", "it", "days", "day", "week"]);

const STOCK_EVENTS: EventType[] = ["stock_received", "stock_shortage", "material_used"];

export function detectLanguage(text: string, tokens: string[]): Language {
  const ta = /[஀-௿]/.test(text), hi = /[ऀ-ॿ]/.test(text), latin = /[a-z]/i.test(text);
  const translit = tokens.some((t) => /^(kal|aayenge|aaya|aaye|nahi|haan|parso|kitna|naalai|indru|varum|sari|illa|enna|evlo|do|sau|pachaas|nooru|irupathu)$/.test(t));
  if ((ta || hi) && latin) return "mixed";
  if (ta) return "ta";
  if (hi) return "hi";
  return translit ? "mixed" : "en";
}

function findOrderId(text: string): OrderId | null {
  const m = text.match(/\b(?:ord(?:er)?)[\s\-#]*(\d{3})\b/i);
  const id = m ? (`ORD-${m[1]}` as OrderId) : null;
  return id && ORDER_CATALOG.includes(id) ? id : null;
}

function classify(text: string, tokens: string[]): { type: EventType; confirmation: ExtractedEvent["confirmation"] } {
  const first = tokens[0];
  const short = tokens.length <= 5;
  if (first && NO.has(first)) {
    const hasNumber = findNumbers(tokens.slice(1)).length > 0;
    if (hasNumber) return { type: "confirmation", confirmation: "correction" };
    if (short) return { type: "confirmation", confirmation: "no" };
  }
  if (first && YES.has(first) && short) return { type: "confirmation", confirmation: "yes" };
  if (/^(which|what|how|when|is|are|do|does|kitna|kitne|kaun|enna|evlo|evvalavu|yenna)\b/.test(text) &&
      !/^(do sau)\b/.test(text)) return { type: "query", confirmation: null };
  for (const type of ["supplier_delay", "stock_shortage", "material_used", "stock_received", "query"] as const) {
    if (KW[type].test(text)) return { type, confirmation: null };
  }
  return { type: "unknown", confirmation: null };
}

export function extractLocal(text: string, today = todayIso()): ExtractedEvent {
  const raw = text.trim();
  const lower = raw.toLowerCase();
  const tokens = tokenize(raw);
  const needs: string[] = [];
  const classified = classify(lower, tokens);
  let { type } = classified;
  const { confirmation } = classified;

  const order_id = findOrderId(raw);
  // Ignore order-id tokens when looking for quantities.
  const orderTok = new Set(tokens.filter((t) => /^ord(er)?-?\d{3}$/.test(t)));
  const spans: NumberSpan[] = findNumbers(tokens).filter((s) => !(s.end - s.start === 1 && orderTok.has(tokens[s.start])))
    .filter((s) => !(s.start > 0 && /^(ord|order)$/.test(tokens[s.start - 1])));

  // "three days late" / "late by 3 days" → delay_days, removed from quantity candidates
  let delay_days: number | null = null;
  const daySpan = spans.find((s) => /^days?$/.test(tokens[s.end] ?? ""));
  if (daySpan) delay_days = daySpan.value;
  const qtySpans = spans.filter((s) => s !== daySpan);

  let quantity: number | null = null;
  if (type === "stock_shortage") {
    const kwIdx = tokens.findIndex((t) => KW.stock_shortage.test(t));
    const before = qtySpans.filter((s) => s.end <= kwIdx).pop();
    quantity = (before ?? qtySpans[qtySpans.length - 1])?.value ?? null;
  } else if (type === "confirmation" && confirmation === "correction") {
    quantity = qtySpans[0]?.value ?? null;
  } else {
    quantity = qtySpans[0]?.value ?? null;
  }

  // Event verbs and stopwords never count as names ("arrived" ≈ "rivet" otherwise).
  const isKeyword = (t: string) => Object.values(KW).some((re) => re.test(t)) || STOPWORDS.has(t) || YES.has(t) || NO.has(t);
  const matTokens = tokens.filter((t) => t.length >= 2 && !isKeyword(t));
  const matHit = bestMatch(matTokens, MATERIAL_CATALOG, 0.75);
  const supHit = bestMatch(matTokens, SUPPLIER_CATALOG, 0.75);
  const material = matHit?.id ?? null;
  const supplier = supHit?.id ?? null;
  if (type === "unknown" && material && quantity != null && tokens.length <= 4) type = "stock_received";
  if (matHit && !isConfident(matHit.score)) needs.push("material");
  if (supHit && !isConfident(supHit.score)) needs.push("supplier");

  let date = resolveDate(raw, today);

  if (STOCK_EVENTS.includes(type)) {
    if (quantity == null) needs.push("quantity");
    if (!material) needs.push("material");
    if (!date) date = today;
  }
  if (type === "supplier_delay") {
    // "three days late" is a delay, not a date (chrono would read it as "in three days").
    if (delay_days != null) date = null;
    if (delay_days == null && !date) needs.push("delay");
    if (!supplier && !material) needs.push("po");
  }

  let confidence = 0.92;
  if (type === "unknown") confidence = 0.3;
  else if (needs.includes("quantity")) confidence = 0.5;
  else if (needs.length) confidence = 0.7;
  if (tokens.length === 0) confidence = 0;

  const unit = material ? createSeed().materials.find((m) => m.id === material)!.unit : null;

  return {
    event_type: type,
    material: type === "query" && !matHit ? null : material,
    quantity: type === "query" || type === "supplier_delay" ? null : quantity,
    unit: type === "query" || type === "supplier_delay" ? null : unit,
    supplier,
    order_id,
    date: type === "query" || type === "confirmation" ? null : date,
    delay_days: type === "supplier_delay" ? delay_days : null,
    confirmation,
    language_detected: detectLanguage(raw, tokens),
    confidence,
    needs_clarification: [...new Set(needs)],
  };
}

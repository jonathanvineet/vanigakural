// Deterministic local extractor: regex + number words + fuzzy match. Works offline.
// Used when the LLM/network fails and for the scripted demo. Never computes risk.
import type { ExtractedEvent, EventType, FactoryState, Language, OrderId } from "@/contracts";
import { findNumbers, normalizeDigits, tokenize, type NumberSpan } from "./numbers";
import { bestMatch, isConfident } from "./fuzzy";
import { factoryCatalog, MATERIAL_CATALOG, MATERIAL_UNITS, ORDER_CATALOG, SUPPLIER_CATALOG } from "./catalog";
import { isMonthToken, resolveDate } from "./dates";
import { todayIso } from "@/data/clock";

const YES = new Set(["yes", "yeah", "yep", "yup", "ok", "okay", "haan", "han", "ha", "haa", "ji", "sari", "seri", "aama", "aamaa", "aam", "correct", "save", "confirm", "sure", "ஆமா", "ஆம்", "சரி", "हाँ", "हां"]);
const NO = new Set(["no", "nope", "nahi", "nahin", "na", "illa", "illai", "vendam", "venam", "cancel", "wrong", "இல்லை", "வேண்டாம்", "नहीं"]);

const KW: Record<Exclude<EventType, "confirmation" | "unknown">, RegExp> = {
  supplier_delay: /\b(late|delay|delayed|behind|der|deri|thamadham|thaamatham|postpone|postponed)\b|தாமத|देर|देरी/,
  stock_shortage: /\b(missing|short|shortage|less|kam|kami|kammi|kuraivu|kuraiva)\b|குறைவு|कम/,
  material_used: /\b(used|use|consumed|utilised|utilized|istemal|lagaya|lagaye|payanpaduthinom)\b|இ?பயன்படுத்தி|इस्तेमाल|उपयोग/,
  stock_received: /\b(received|receive|arrived|arrive|came|come|got|delivered|delivery|aaya|aaye|aayi|aayenge|aayega|aa|varum|vandhuchu|vanthuchu|vanthathu|vandhathu)\b|வரும்|வந்தது|வந்தன|வந்துச்சு|கிடைத்த|आया|आई|आए|आएँगे|आएगा|आएँगी|आएंगी|मिला|मिले|मिली/,
  query: /^(which|what|how|when|is|are|do|does|kitna|kitne|kaun|enna|evlo|evvalavu|yenna)\b|\?$/,
};

const STOPWORDS = new Set(["the", "from", "for", "and", "only", "will", "be", "is", "are", "of", "to", "by", "we", "our", "this", "that", "with", "in", "on", "at", "it", "days", "day", "week"]);

const STOCK_EVENTS: EventType[] = ["stock_received", "stock_shortage", "material_used"];
export const STOCK_QUESTION = /\b(how much|how many|kitna|kitne|evlo|evvalavu)\b|எத்தனை|எவ்வளவு|कितने|कितनी|कितना/;
const RISK_QUESTION = /(?:ஆர்டர்|ஆணை).*(?:ஆபத்த|தாமத)|(?:ऑर्डर|आदेश).*(?:जोखिम|खतरे)|\b(which|what).*(risk|late)\b/;
const DAY = /^(days?|நாள்|நாட்கள்|naal|naatkal|din|दिन|दिनों)$/;
export const NON_KG_WEIGHT = /\b(?:tonnes?|tons?|bags?|sacks?|grams?|pounds?|lbs?)\b|டன்|மூட்டை|टन|बोरी/u;

export function detectLanguage(text: string, tokens: string[]): Language {
  const ta = /[஀-௿]/.test(text), hi = /[ऀ-ॿ]/.test(text), latin = /[a-z]/i.test(text);
  const translit = tokens.some((t) => /^(kal|aayenge|aaya|aaye|nahi|haan|parso|kitna|naalai|indru|varum|sari|illa|enna|evlo|do|sau|pachaas|nooru|irupathu)$/.test(t));
  if ((ta || hi) && latin) return "mixed";
  if (ta) return "ta";
  if (hi) return "hi";
  return translit ? "mixed" : "en";
}

function findOrderId(text: string, orders: OrderId[]): OrderId | null {
  const m = text.match(/\b(?:ord(?:er)?)[\s\-#]*(\d{3})\b/i);
  const id = m ? (`ORD-${m[1]}` as OrderId) : null;
  return id && orders.includes(id) ? id : null;
}

function classify(text: string, tokens: string[]): { type: EventType; confirmation: ExtractedEvent["confirmation"] } {
  const first = tokens[0];
  if (first && NO.has(first)) {
    const correction = findNumbers(tokens.slice(1));
    if (correction.length === 1 && correction[0].start === 0 && correction[0].end === tokens.length - 1) {
      return { type: "confirmation", confirmation: "correction" };
    }
    if (tokens.length === 1 || ["no thanks", "nahi ji", "नहीं जी"].includes(tokens.join(" "))) return { type: "confirmation", confirmation: "no" };
    return { type: "unknown", confirmation: null };
  }
  if (first && YES.has(first)) {
    if (tokens.length === 1 || ["yes save", "yes please", "haan ji", "हाँ जी", "हाँ सहेजें", "ஆம் சேமி"].includes(tokens.join(" "))) {
      return { type: "confirmation", confirmation: "yes" };
    }
    return { type: "unknown", confirmation: null };
  }
  if (STOCK_QUESTION.test(text) || RISK_QUESTION.test(text)) return { type: "query", confirmation: null };
  if (/^(which|what|how|when|is|are|do|does|kitna|kitne|kaun|enna|evlo|evvalavu|yenna)\b/.test(text) &&
      !/^(do sau)\b/.test(text)) return { type: "query", confirmation: null };
  for (const type of ["supplier_delay", "stock_shortage", "material_used", "stock_received", "query"] as const) {
    if (KW[type].test(text)) return { type, confirmation: null };
  }
  return { type: "unknown", confirmation: null };
}

export function extractLocal(text: string, today = todayIso(), state?: FactoryState): ExtractedEvent {
  const catalog = state ? factoryCatalog(state) : { materials: MATERIAL_CATALOG, suppliers: SUPPLIER_CATALOG, orders: ORDER_CATALOG, units: MATERIAL_UNITS };
  const raw = normalizeDigits(text.trim()).replace(/(?:எம்|एम|\bm)\s+6\b/gi, (id) => id.replace(/\s+/g, ""));
  const lower = raw.toLowerCase();
  const tokens = tokenize(raw);
  const needs: string[] = [];
  const classified = classify(lower, tokens);
  let { type } = classified;
  const { confirmation } = classified;

  const order_id = findOrderId(raw, catalog.orders);
  // Ignore order-id tokens when looking for quantities.
  const orderTok = new Set(tokens.filter((t) => /^ord(er)?-?\d{3}$/.test(t)));
  const spans: NumberSpan[] = findNumbers(tokens).filter((s) => !(s.end - s.start === 1 && orderTok.has(tokens[s.start])))
    .filter((s) => !(s.start > 0 && /^(ord|order)$/.test(tokens[s.start - 1])) && tokens[s.end] !== "mm");

  // "three days late" / "late by 3 days" → delay_days, removed from quantity candidates
  let delay_days: number | null = null;
  const daySpan = spans.find((s) => DAY.test(tokens[s.end] ?? ""));
  if (daySpan) delay_days = daySpan.value;
  const qtySpans = spans.filter((s) => s !== daySpan &&
    !isMonthToken(tokens[s.start - 1]) && !isMonthToken(tokens[s.end]));

  let quantity: number | null = null;
  if (type === "stock_shortage") {
    const kwIdx = tokens.findIndex((t) => KW.stock_shortage.test(t));
    const before = qtySpans.filter((s) => s.end <= kwIdx).pop();
    quantity = (before ?? qtySpans[qtySpans.length - 1])?.value ?? null;
  } else if (type === "confirmation" && confirmation === "correction") {
    quantity = qtySpans[0]?.value ?? null;
  } else if (qtySpans.length === 1) {
    quantity = qtySpans[0].value;
  }

  // Event verbs and stopwords never count as names ("arrived" ≈ "rivet" otherwise).
  const isKeyword = (t: string) => Object.values(KW).some((re) => re.test(t)) || STOPWORDS.has(t) || YES.has(t) || NO.has(t);
  const matTokens = tokens.filter((t) => t.length >= 2 && !isKeyword(t));
  const matHit = bestMatch(matTokens, catalog.materials, 0.75);
  const supHit = bestMatch(matTokens, catalog.suppliers, 0.75);
  const material = matHit?.id ?? null;
  const supplier = supHit?.id ?? null;
  if (type === "unknown" && material && quantity != null && tokens.length <= 4) type = "stock_received";
  if (matHit && !isConfident(matHit.score)) needs.push("material");
  if (supHit && !isConfident(supHit.score)) needs.push("supplier");

  let date = resolveDate(raw, today);

  if (STOCK_EVENTS.includes(type)) {
    if (material && catalog.units.get(material) === "kg" && NON_KG_WEIGHT.test(lower)) {
      quantity = null; // A tonne/bag is never silently interpreted as a kilogram.
      needs.push("unit");
    }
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

  const unit = material ? catalog.units.get(material) ?? null : null;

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
    language_detected: detectLanguage(text, tokens),
    confidence,
    needs_clarification: [...new Set(needs)],
  };
}

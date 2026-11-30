// Answers to questions, built only from engine output. 2–3 short sentences.
import type { FactoryState, RiskResult } from "@/contracts";
import { numberToWords } from "@/nlu/numbers";

export function answerQuery(text: string, state: FactoryState, risk: RiskResult): string {
  const t = text.toLowerCase();
  const mat = state.materials.find((m) => m.aliases.some((a) => t.includes(a)) || t.includes(m.name.toLowerCase()));
  if (mat && /(how much|how many|stock|left|have)/.test(t) && !/risk|late/.test(t)) {
    return `We have ${numberToWords(mat.on_hand)} ${mat.name.toLowerCase()}${mat.on_hand === 1 ? "" : "s"} on hand.`;
  }
  return riskSummary(state, risk);
}

export function riskSummary(state: FactoryState, risk: RiskResult): string {
  const at = risk.orders.filter((o) => o.status === "at_risk");
  if (at.length === 0) return "No orders are at risk. All orders finish on time.";
  const list = at
    .map((o) => `${o.order_id}${o.late_by_days ? `, ${numberToWords(o.late_by_days)} day${o.late_by_days > 1 ? "s" : ""} late` : ""}`)
    .join(", and ");
  const short = risk.materials.find((m) => m.shortfall > 0);
  const material = short && state.materials.find((m) => m.id === short.material_id);
  const name = material?.unit === "kg" ? material.name : material?.name.split(" ")[0];
  return `${at.length === 1 ? "One order is" : `${cap(numberToWords(at.length))} orders are`} at risk: ${list}.` +
    (short ? ` ${name} shortfall is ${numberToWords(short.shortfall)} ${material?.unit === "kg" ? "kilograms" : "units"}.` : "");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

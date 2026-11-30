// Relative date resolution against now(). English via chrono-node; Tamil/Hindi words via tables.
import * as chrono from "chrono-node";
import type { IsoDate } from "@/contracts";
import { addDays, weekday } from "@/engine/dates";
import { todayIso } from "@/data/clock";
import { normalizeDigits, tokenize } from "./numbers";

const pad = (n: number) => String(n).padStart(2, "0");

// "kal" (Hindi) is tomorrow or yesterday depending on tense.
const HI_PAST = /^(aaya|aaye|aayi|aya|aye|tha|thi|the|gaya|gaye|mila|mile|hua|hue|आया|आई|आए|मिले|मिली|था|थी|थे)$/;
const months = [
  ["january", "ஜனவரி", "जनवरी"], ["february", "பிப்ரவரி", "फ़रवरी", "फरवरी"],
  ["march", "மார்ச்", "मार्च"], ["april", "ஏப்ரல்", "अप्रैल"],
  ["may", "மே", "मई"], ["june", "ஜூன்", "जून"],
  ["july", "ஜூலை", "जुलाई"], ["august", "ஆகஸ்ட்", "अगस्त"],
  ["september", "செப்டம்பர்", "सितंबर", "सितम्बर"], ["october", "அக்டோபர்", "अक्टूबर"],
  ["november", "நவம்பர்", "नवंबर", "नवम्बर"], ["december", "டிசம்பர்", "दिसंबर", "दिसम्बर"],
];
const monthNames = new Map(months.flatMap(([name, ...aliases]) => [name, ...aliases].map((alias) => [alias.normalize("NFC"), name] as const)));
export const isMonthToken = (token?: string) => token != null && monthNames.has(token);

/** Returns an ISO date if the text mentions one, else null. */
export function resolveDate(text: string, today: IsoDate = todayIso()): IsoDate | null {
  const t = normalizeDigits(text).toLowerCase();
  const tokens = tokenize(t);
  if (/(நாளைக்கு|நாளை|\bnaalai(ku|kku)?\b|\btomorrow\b)/.test(t)) return addDays(today, 1);
  if (/(இன்று|இன்னைக்கு|\bindru\b|\binniki\b|\btoday\b|\baaj\b|(?:^|\s)आज(?=\s|$))/.test(t)) return today;
  if (/(நேற்று|\bnethu\b|\bnetru\b|\byesterday\b)/.test(t)) return addDays(today, -1);
  if (tokens.includes("parso") || tokens.includes("परसों")) return addDays(today, tokens.some((token) => HI_PAST.test(token)) ? -2 : 2);
  if (tokens.includes("kal") || tokens.includes("कल")) return addDays(today, tokens.some((token) => HI_PAST.test(token)) ? -1 : 1);

  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const wd = t.match(/\b(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (wd) {
    // "Friday" / "next Monday" = the coming occurrence (Indian usage). See docs/DECISIONS.md.
    let delta = (days.indexOf(wd[2]) - weekday(today) + 7) % 7;
    if (delta === 0) delta = 7;
    return addDays(today, delta);
  }

  const [y, m, d] = today.split("-").map(Number);
  const ref = new Date(Date.UTC(y, m - 1, d, 6, 30)); // noon IST
  const forChrono = normalizeDigits(text).replace(/[\p{L}\p{M}]+/gu, (token) => monthNames.get(token.toLowerCase()) ?? token);
  const res = chrono.en.parse(forChrono, { instant: ref, timezone: 330 }, { forwardDate: true })[0];
  if (!res || !res.start.isCertain("day")) return null;
  return `${res.start.get("year")}-${pad(res.start.get("month")!)}-${pad(res.start.get("day")!)}`;
}

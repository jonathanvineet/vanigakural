// Relative date resolution against now(). English via chrono-node; Tamil/Hindi words via tables.
import * as chrono from "chrono-node";
import type { IsoDate } from "@/contracts";
import { addDays, weekday } from "@/engine/dates";
import { todayIso } from "@/data/clock";

const pad = (n: number) => String(n).padStart(2, "0");

// "kal" (Hindi) is tomorrow or yesterday depending on tense.
const HI_PAST = /\b(aaya|aaye|aayi|aya|aye|tha|thi|the|gaya|gaye|mila|mile|hua|hue)\b/;

/** Returns an ISO date if the text mentions one, else null. */
export function resolveDate(text: string, today: IsoDate = todayIso()): IsoDate | null {
  const t = text.toLowerCase();
  if (/(நாளைக்கு|நாளை|\bnaalai(ku|kku)?\b|\btomorrow\b)/.test(t)) return addDays(today, 1);
  if (/(இன்று|இன்னைக்கு|\bindru\b|\binniki\b|\btoday\b|\baaj\b)/.test(t)) return today;
  if (/(நேற்று|\bnethu\b|\bnetru\b|\byesterday\b)/.test(t)) return addDays(today, -1);
  if (/\bparso\b/.test(t)) return addDays(today, HI_PAST.test(t) ? -2 : 2);
  if (/\bkal\b/.test(t)) return addDays(today, HI_PAST.test(t) ? -1 : 1);

  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const wd = t.match(/\b(next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (wd) {
    // "Friday" / "next Monday" = the coming occurrence (Indian usage). See DECISIONS.md.
    let delta = (days.indexOf(wd[2]) - weekday(today) + 7) % 7;
    if (delta === 0) delta = 7;
    return addDays(today, delta);
  }

  const [y, m, d] = today.split("-").map(Number);
  const ref = new Date(Date.UTC(y, m - 1, d, 6, 30)); // noon IST
  const res = chrono.en.parse(text, { instant: ref, timezone: 330 }, { forwardDate: true })[0];
  if (!res || !res.start.isCertain("day")) return null;
  return `${res.start.get("year")}-${pad(res.start.get("month")!)}-${pad(res.start.get("day")!)}`;
}

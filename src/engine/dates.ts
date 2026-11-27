// Calendar helpers on YYYY-MM-DD strings (timezone-free; dates are IST calendar dates).
import type { IsoDate } from "@/contracts";

const toUtc = (iso: IsoDate) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number): IsoDate => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: IsoDate, n: number): IsoDate => fromUtc(toUtc(iso) + n * 86_400_000);
export const diffDays = (a: IsoDate, b: IsoDate): number => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
/** 0 = Sunday … 6 = Saturday */
export const weekday = (iso: IsoDate): number => new Date(toUtc(iso)).getUTCDay();

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "3 December" */
export const spokenDate = (iso: IsoDate): string => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};
/** "Thu 3 Dec" */
export const shortDate = (iso: IsoDate): string => {
  const [, m, d] = iso.split("-").map(Number);
  return `${DAYS[weekday(iso)].slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
};

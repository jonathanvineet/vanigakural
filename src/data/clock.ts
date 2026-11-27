// Single source of "today". All relative dates resolve against now(). The demo may override it.
export const DEFAULT_NOW = "2026-11-26T10:00:00+05:30"; // Thursday, Asia/Kolkata
export const TIMEZONE = "Asia/Kolkata";

let override: Date | null = null;

export function now(): Date {
  return override ?? new Date(DEFAULT_NOW);
}

export function setNow(d: Date | null): void {
  override = d;
}

/** Today's calendar date in IST as YYYY-MM-DD. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(now());
}

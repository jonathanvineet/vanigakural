// Storage seam. M1 ships a localStorage implementation; swap for a DB later without touching callers.
import type { Decision, FactoryState, LoggedEvent } from "@/contracts";

export interface Repository {
  getState(): FactoryState;
  saveState(state: FactoryState): void;
  getEvents(): LoggedEvent[];
  appendEvent(e: LoggedEvent): void;
  updateEvent(id: string, patch: Partial<LoggedEvent>): void;
  getDecisions(): Decision[];
  appendDecision(d: Decision): void;
  /** Restore the seed and clear events/decisions. */
  reset(): void;
  exportJson(): string;
}

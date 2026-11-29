// App store: Repository + engine. The only writer of factory state. Framework-agnostic.
import type { Decision, ExtractedEvent, LoggedEvent, RecoveryOption, RiskResult, Role, Selectors } from "@/contracts";
import { applyEvent, buildRecoveryScenarios, simulate, type Scenario } from "@/engine";
import type { Repository } from "./repository";
import { todayIso } from "./clock";
import type { Blueprint } from "./onboarding/workspace";

let seq = 0;
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export class AppStore {
  private listeners = new Set<() => void>();
  private version = 0;
  private cache: { v: number; risk: RiskResult; scenarios: Scenario[] } | null = null;

  constructor(private repo: Repository) {}

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getVersion = () => this.version;
  private changed() { this.version++; this.cache = null; this.listeners.forEach((l) => l()); }

  private computed() {
    if (!this.cache || this.cache.v !== this.version) {
      const state = this.repo.getState();
      const risk = simulate(state, todayIso());
      this.cache = { v: this.version, risk, scenarios: buildRecoveryScenarios(state, todayIso(), risk) };
    }
    return this.cache;
  }

  get state() { return this.repo.getState(); }
  risk(): RiskResult { return this.computed().risk; }
  recoveryOptions(): RecoveryOption[] { return this.computed().scenarios.map((s) => s.option); }
  events(): LoggedEvent[] { return this.repo.getEvents(); }
  decisions(): Decision[] { return this.repo.getDecisions(); }
  workspaces() { return this.repo.workspaces(); }
  createWorkspace(name: string, blueprint: Blueprint) {
    this.repo.createWorkspace({ id: newId("workspace"), name, blueprint });
    this.changed();
  }
  switchWorkspace(id: string) { this.repo.switchWorkspace(id); this.changed(); }

  selectors: Selectors = {
    getRiskSummary: () => this.risk(),
    getOrders: () => this.state.orders,
    getMaterials: () => this.state.materials,
    getRecoveryOptions: () => this.recoveryOptions(),
    getEventLog: () => this.events(),
  };

  logEvent(e: LoggedEvent) { this.repo.appendEvent(e); this.changed(); }
  updateEvent(id: string, patch: Partial<LoggedEvent>) { this.repo.updateEvent(id, patch); this.changed(); }

  /** The ONLY path that changes stock/PO state from an event. Caller must pass user-confirmed values. */
  commitConfirmed(eventId: string, finalValues: ExtractedEvent, outcome: LoggedEvent["confirmation_outcome"]) {
    const next = applyEvent(this.repo.getState(), finalValues);
    this.repo.saveState(next);
    this.repo.updateEvent(eventId, { final_values: finalValues, confirmation_outcome: outcome });
    this.changed();
  }

  decide(optionId: RecoveryOption["id"], outcome: "approved" | "rejected", role: Role): Decision {
    if (role !== "owner") throw new Error("Only the owner can decide on recovery options");
    const sc = this.computed().scenarios.find((s) => s.option.id === optionId);
    if (!sc) throw new Error(`No recovery option ${optionId}`);
    if (outcome === "approved") this.repo.saveState(sc.apply(this.repo.getState()));
    const d: Decision = {
      id: newId("dec"), timestamp: new Date().toISOString(), option_id: optionId, outcome, role,
      note: `${outcome === "approved" ? "Approved" : "Rejected"}: ${sc.option.title}. Logged only; nothing sent.`,
    };
    this.repo.appendDecision(d);
    this.changed();
    return d;
  }

  reset() { this.repo.reset(); this.changed(); }
  exportJson() { return this.repo.exportJson(); }
}

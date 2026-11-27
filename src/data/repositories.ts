// Repository implementations: in-memory (tests, SSR) and localStorage (browser).
import type { Decision, FactoryState, LoggedEvent } from "@/contracts";
import type { Repository } from "./repository";
import { createSeed } from "./seed";

interface Snapshot { version: 1; state: FactoryState; events: LoggedEvent[]; decisions: Decision[] }
const fresh = (): Snapshot => ({ version: 1, state: createSeed(), events: [], decisions: [] });

abstract class BaseRepository implements Repository {
  protected abstract load(): Snapshot;
  protected abstract store(s: Snapshot): void;
  private mutate(fn: (s: Snapshot) => void) { const s = this.load(); fn(s); this.store(s); }

  getState() { return this.load().state; }
  saveState(state: FactoryState) { this.mutate((s) => { s.state = state; }); }
  getEvents() { return this.load().events; }
  appendEvent(e: LoggedEvent) { this.mutate((s) => { s.events.push(e); }); }
  updateEvent(id: string, patch: Partial<LoggedEvent>) {
    this.mutate((s) => { s.events = s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)); });
  }
  getDecisions() { return this.load().decisions; }
  appendDecision(d: Decision) { this.mutate((s) => { s.decisions.push(d); }); }
  reset() { this.store(fresh()); }
  exportJson() {
    const s = this.load();
    return JSON.stringify({ note: "Illustrative demo data", exported_state: s.state, events: s.events, decisions: s.decisions }, null, 2);
  }
}

export class MemoryRepository extends BaseRepository {
  private snap = fresh();
  protected load() { return structuredClone(this.snap); }
  protected store(s: Snapshot) { this.snap = structuredClone(s); }
}

const KEY = "supplyguard.v1";
export class LocalStorageRepository extends BaseRepository {
  private cache: Snapshot | null = null;
  protected load(): Snapshot {
    if (!this.cache) {
      try {
        const raw = window.localStorage.getItem(KEY);
        const parsed = raw ? (JSON.parse(raw) as Snapshot) : null;
        this.cache = parsed?.version === 1 && parsed.state?.plan ? parsed : fresh();
      } catch {
        this.cache = fresh();
      }
    }
    return structuredClone(this.cache);
  }
  protected store(s: Snapshot) {
    this.cache = structuredClone(s);
    try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full/blocked: keep in memory */ }
  }
}

export const createRepository = (): Repository =>
  typeof window !== "undefined" && "localStorage" in window ? new LocalStorageRepository() : new MemoryRepository();

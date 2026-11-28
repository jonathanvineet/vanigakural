// Repository implementations: in-memory (tests, SSR) and localStorage (browser).
import type { Decision, FactoryState, LoggedEvent } from "@/contracts";
import type { Repository } from "./repository";
import { createSeed } from "./seed";
import { createPrecastSeed } from "./precast/seed";
import { createWorkspaceSeed, DEFAULT_WORKSPACE, workspaceSchema, type Workspace } from "./onboarding/workspace";
import { z } from "zod";

interface Snapshot { version: 1; state: FactoryState; events: LoggedEvent[]; decisions: Decision[] }
const fresh = (seed: () => FactoryState): Snapshot => ({ version: 1, state: seed(), events: [], decisions: [] });
const indexSchema = z.object({ active: z.string(), entries: z.array(workspaceSchema).max(20) });
type WorkspaceIndex = z.infer<typeof indexSchema>;
const defaultIndex = (): WorkspaceIndex => ({ active: DEFAULT_WORKSPACE.id, entries: [] });

abstract class BaseRepository implements Repository {
  protected index = defaultIndex();
  constructor(protected seed: () => FactoryState) {}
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
  protected saveIndex() {}
  protected initialSnapshot() {
    const workspace = this.index.entries.find((entry) => entry.id === this.index.active);
    return fresh(workspace ? () => createWorkspaceSeed(workspace.blueprint) : this.seed);
  }
  workspaces() { return { active: this.index.active, entries: [DEFAULT_WORKSPACE, ...this.index.entries.map(({ id, name }) => ({ id, name }))] }; }
  createWorkspace(workspace: Workspace) {
    const entry = workspaceSchema.parse(workspace);
    if (this.index.entries.length >= 20) throw new Error("This browser already has 20 mock workspaces.");
    if (this.index.entries.some((saved) => saved.id === entry.id)) throw new Error("That workspace already exists.");
    createWorkspaceSeed(entry.blueprint);
    this.index = { active: entry.id, entries: [...this.index.entries, entry] };
    this.saveIndex();
  }
  switchWorkspace(id: string) {
    if (id !== DEFAULT_WORKSPACE.id && !this.index.entries.some((entry) => entry.id === id)) throw new Error("Workspace not found.");
    this.index = { ...this.index, active: id };
    this.saveIndex();
  }
  reset() { this.store(this.initialSnapshot()); }
  exportJson() {
    const s = this.load();
    return JSON.stringify({ note: "Illustrative demo data", workspace: this.workspaces().entries.find((entry) => entry.id === this.index.active)?.name,
      exported_state: s.state, events: s.events, decisions: s.decisions }, null, 2);
  }
}

export class MemoryRepository extends BaseRepository {
  private snapshots = new Map<string, Snapshot>();
  constructor(seed: () => FactoryState = createSeed) { super(seed); }
  protected load() { return structuredClone(this.snapshots.get(this.index.active) ?? this.initialSnapshot()); }
  protected store(s: Snapshot) { this.snapshots.set(this.index.active, structuredClone(s)); }
}

const KEY = "supplyguard.precast.v1";
const INDEX_KEY = "supplyguard.workspaces.v1";
export class LocalStorageRepository extends BaseRepository {
  constructor(private storage: Pick<Storage, "getItem" | "setItem"> = window.localStorage) {
    super(createPrecastSeed);
    try {
      const result = indexSchema.safeParse(JSON.parse(this.storage.getItem(INDEX_KEY) ?? "null"));
      if (result.success) {
        this.index = result.data;
        if (!this.workspaces().entries.some((entry) => entry.id === this.index.active)) this.index.active = DEFAULT_WORKSPACE.id;
      }
    } catch { /* Start with the bundled workspace. */ }
  }
  private cache = new Map<string, Snapshot>();
  private key() { return this.index.active === DEFAULT_WORKSPACE.id ? KEY : `supplyguard.state.${this.index.active}`; }
  protected saveIndex() {
    try { this.storage.setItem(INDEX_KEY, JSON.stringify(this.index)); } catch { /* Keep in memory. */ }
  }
  protected load(): Snapshot {
    const key = this.key();
    let snapshot = this.cache.get(key);
    if (!snapshot) {
      try {
        const raw = this.storage.getItem(key);
        const parsed = raw ? (JSON.parse(raw) as Snapshot) : null;
        snapshot = parsed?.version === 1 && parsed.state?.plan ? parsed : this.initialSnapshot();
      } catch {
        snapshot = this.initialSnapshot();
      }
      this.cache.set(key, snapshot);
    }
    return structuredClone(snapshot);
  }
  protected store(s: Snapshot) {
    const key = this.key();
    this.cache.set(key, structuredClone(s));
    try { this.storage.setItem(key, JSON.stringify(s)); } catch { /* storage full/blocked: keep in memory */ }
  }
}

export function createRepository(): Repository {
  try { if (typeof window !== "undefined") return new LocalStorageRepository(); } catch { /* Storage unavailable. */ }
  return new MemoryRepository(createPrecastSeed);
}

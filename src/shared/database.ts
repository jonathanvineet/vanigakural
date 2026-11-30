import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import type { FactoryState } from "@/contracts";
import { createPrecastSeed } from "@/data/precast/seed";
import { todayIso } from "@/data/clock";
import { applyEvent, ApplyError, buildRecoveryScenarios, simulate } from "@/engine";
import { extractLocal } from "@/nlu/extractLocal";
import { canApply, correctedEvent, type Actor, type AuditDecision, type ControllerView, type Entry, type Submission } from "./contracts";

type Grant = { actor: Actor; digest: string; until: number };
type Snapshot = {
  state: FactoryState; entries: Entry[]; decisions: AuditDecision[]; sessions: Grant[]; invitations: Grant[];
  revision: number; lastReport?: string;
};
export const SESSION_AGE = 30 * 24 * 60 * 60;
const token = () => randomBytes(24).toString("hex");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const owner: Actor = { id: "controller", name: "Controller", role: "owner" };
export class SharedError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function controllerKeyMatches(key: string) {
  const expected = process.env.FIELD_CONTROLLER_KEY?.trim();
  return Boolean(expected && expected.length >= 16 &&
    timingSafeEqual(Buffer.from(digest(key), "hex"), Buffer.from(digest(expected), "hex")));
}

export class SharedDatabase {
  constructor(private directory: string) {}
  private file() { return join(this.directory, "workspace-v1.json"); }
  private read(): Snapshot {
    try { return JSON.parse(readFileSync(this.file(), "utf8")) as Snapshot; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return { state: createPrecastSeed(), entries: [], decisions: [], sessions: [], invitations: [], revision: 0 };
    }
  }
  // All calls complete synchronously within one server instance. Rename commits the event and state together.
  private mutate<T>(update: (data: Snapshot) => T): T {
    const data = this.read();
    const result = update(data);
    mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    const staging = this.file() + ".next";
    writeFileSync(staging, JSON.stringify(data), { mode: 0o600, flush: true });
    renameSync(staging, this.file());
    return result;
  }
  actor(session: string | undefined): Actor | undefined {
    if (!session) return;
    const hash = digest(session);
    return this.read().sessions.find((entry) => entry.digest === hash && entry.until > Date.now())?.actor;
  }
  private session(data: Snapshot, actor: Actor) {
    const code = token();
    data.sessions = data.sessions.filter((entry) => entry.until > Date.now());
    data.sessions.push({ actor, digest: digest(code), until: Date.now() + SESSION_AGE * 1000 });
    return { code, actor };
  }
  login() { return this.mutate((data) => this.session(data, owner)); }
  invite(name: string, role: "staff" | "production") {
    return this.mutate((data) => {
      const code = token();
      data.invitations = data.invitations.filter((entry) => entry.until > Date.now());
      data.invitations.push({ actor: { id: randomUUID(), role, name }, digest: digest(code), until: Date.now() + 15 * 60_000 });
      return code;
    });
  }
  join(code: string) {
    return this.mutate((data) => {
      const index = data.invitations.findIndex((entry) => entry.digest === digest(code) && entry.until > Date.now());
      if (index < 0) throw new SharedError("This enrollment link expired or was already used. Ask your controller for a new link.", 404);
      const [grant] = data.invitations.splice(index, 1);
      return this.session(data, grant.actor);
    });
  }
  revoke(id: string) { this.mutate((data) => { data.sessions = data.sessions.filter((entry) => entry.actor.id !== id); }); }
  view(): ControllerView {
    const data = this.read();
    const risk = simulate(data.state, todayIso());
    return { state: data.state, risk, options: buildRecoveryScenarios(data.state, todayIso(), risk).map(({ option }) => option),
      entries: data.entries, devices: data.sessions.filter((entry) => entry.actor.role !== "owner" && entry.until > Date.now()).map(({ actor }) => actor),
      decisions: data.decisions, revision: data.revision };
  }
  send(actor: Actor, update: Submission) {
    return this.mutate((data) => {
      const prior = data.entries.find((entry) => entry.id === update.id && entry.actor.id === actor.id);
      if (prior) return prior;
      if (data.entries.some((entry) => entry.id === update.id)) throw new SharedError("Update ID is already in use.", 409);
      const parsed = extractLocal(update.edited ?? update.raw, todayIso(), data.state);
      const event = correctedEvent(parsed, update.quantity);
      const entry: Entry = { ...update, actor, event, at: new Date().toISOString(),
        outcome: update.action === "discarded" ? "discarded" : "review" };
      if (update.action === "confirmed" && canApply(event, actor.role, data.state)) {
        try {
          data.state = applyEvent(data.state, event);
          data.revision++;
          entry.outcome = "saved";
        } catch (error) {
          if (!(error instanceof ApplyError)) throw error;
        }
      }
      data.entries.push(entry);
      return entry;
    });
  }
  review(actor: Actor, id: string, corrected: string | null, reason: string, apply: boolean) {
    return this.mutate((data) => {
      const entry = data.entries.find((item) => item.id === id && item.outcome === "review");
      if (!entry) throw new SharedError("This report has already been resolved or no longer exists.", 409);
      const event = corrected ? extractLocal(corrected, todayIso(), data.state) : entry.event;
      if (apply) {
        if (!canApply(event, "owner", data.state)) throw new SharedError("Enter a clear update with the material and quantity or delivery date.");
        try { data.state = applyEvent(data.state, event); }
        catch (error) { if (error instanceof ApplyError) throw new SharedError(error.message); throw error; }
        data.revision++;
        if (event.event_type === "supplier_delay") data.lastReport = entry.id;
      }
      entry.outcome = apply ? "applied" : "dismissed";
      entry.resolution = { by: actor.name, at: new Date().toISOString(), reason, corrected, applied: apply ? event : null };
      return entry;
    });
  }
  decide(actor: Actor, id: "A" | "B", approve: boolean, revision: number) {
    return this.mutate((data) => {
      if (data.revision !== revision) throw new SharedError("The plan changed. Review the current options and try again.", 409);
      const scenario = buildRecoveryScenarios(data.state, todayIso()).find(({ option }) => option.id === id);
      if (!scenario) throw new SharedError("This recovery option is no longer available.", 409);
      if (approve) data.state = scenario.apply(data.state);
      data.revision++;
      const decision: AuditDecision = { id: randomUUID(), by: actor.name, at: new Date().toISOString(), text: scenario.option.title,
        outcome: approve ? "approved" : "rejected", reportId: data.lastReport };
      data.decisions.push(decision);
      return decision;
    });
  }
}

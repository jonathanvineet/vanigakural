import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { SharedDatabase } from "./database";
import type { Submission } from "./contracts";

let directory: string;
let db: SharedDatabase;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "supplyguard-test-"));
  db = new SharedDatabase(directory);
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

const update = (raw: string): Submission => ({
  id: randomUUID(), raw, edited: null, source: "typed", action: "confirmed", quantity: null,
});

it("enrolls a device once and revokes its persisted session", () => {
  const invite = db.invite("Casting Bay", "production");
  const session = db.join(invite);
  expect(db.join.bind(db, invite)).toThrow(/already used/);
  expect(new SharedDatabase(directory).actor(session.code)).toEqual(session.actor);
  db.revoke(session.actor.id);
  expect(db.actor(session.code)).toBeUndefined();
});

it("keeps receipt retries idempotent and routes a delay through review and recovery", () => {
  const field = db.join(db.invite("Warehouse", "staff")).actor;
  const controller = db.login().actor;
  const initial = db.view();
  const receipt = update("400 kg rebar received from Span Steel Trading");
  const result = db.send(field, receipt);
  expect(result.outcome).toBe("saved");
  expect(new SharedDatabase(directory).send(field, receipt)).toEqual(result);
  const after = db.view();
  expect(after.state.materials.find((item) => item.id === "rebar")?.on_hand)
    .toBe((initial.state.materials.find((item) => item.id === "rebar")?.on_hand ?? 0) + 400);
  expect(after.entries).toHaveLength(1);

  const delay = db.send(field, update("Bay Cement Supply cement will arrive three days late"));
  expect(delay.outcome).toBe("review");
  expect(db.view().risk.at_risk_order_ids).toEqual([]);
  db.review(controller, delay.id, null, "Confirmed the revised delivery date.", true);
  const changed = db.view();
  expect(changed.risk.at_risk_order_ids).toEqual(["ORD-241", "ORD-242"]);
  expect(changed.risk.warning_lead_days).toBe(4);
  expect(() => db.decide(controller, "A", true, after.revision)).toThrow(/plan changed/);
  const decision = db.decide(controller, "A", true, changed.revision);
  expect(decision.reportId).toBe(delay.id);
  expect(db.view().risk.at_risk_order_ids).toEqual([]);
});

it("audits discarded and out-of-role updates without changing inventory", () => {
  const field = db.join(db.invite("Casting Bay", "production")).actor;
  const initial = db.view().state;
  const receipt = update("400 kg rebar received from Span Steel Trading");
  expect(db.send(field, receipt).outcome).toBe("review");
  expect(db.send(field, { ...receipt, id: randomUUID(), action: "discarded" }).outcome).toBe("discarded");
  expect(db.view().state).toEqual(initial);
});

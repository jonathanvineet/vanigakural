import { describe, expect, it } from "vitest";
import { AppStore } from "@/data/store";
import { MemoryRepository } from "@/data/repositories";
import { VoiceController } from "./controller";
import { ROLE_DENIED_MESSAGE } from "@/contracts";

const setup = (role: "owner" | "staff" | "production" = "owner") => {
  const store = new AppStore(new MemoryRepository());
  return { store, vc: new VoiceController(store, undefined, role) };
};
const al = (s: AppStore) => s.state.materials.find((m) => m.id === "aluminium_sheet")!.on_hand;
const riv = (s: AppStore) => s.state.materials.find((m) => m.id === "m6_rivet")!.on_hand;

describe("confirmation before save", () => {
  it("an unconfirmed quantity never persists", async () => {
    const { store, vc } = setup();
    await vc.typeInstead("200 aluminium sheets received from Kumar Traders");
    expect(vc.getSnapshot().state).toBe("CONFIRMING");
    expect(al(store)).toBe(120);
    expect(store.events()[0]).toMatchObject({ confirmation_outcome: "pending", final_values: null });
  });

  it("rejecting leaves stock unchanged and logs rejected", async () => {
    const { store, vc } = setup();
    await vc.typeInstead("200 aluminium sheets received");
    vc.reject();
    expect(al(store)).toBe(120);
    expect(store.events()[0]).toMatchObject({ confirmation_outcome: "rejected", final_values: null });
  });

  it("a new update supersedes an unanswered readback without saving it", async () => {
    const { store, vc } = setup();
    await vc.typeInstead("200 aluminium sheets received");
    await vc.typeInstead("50 rivets received");
    expect(al(store)).toBe(120);
    expect(store.events()[0].confirmation_outcome).toBe("rejected");
  });

  it("spoken yes saves; readback reads stock 320", async () => {
    const { store, vc } = setup();
    await vc.typeInstead("200 aluminium sheets received from Kumar Traders");
    expect(vc.getSnapshot().reply).toBe("Two hundred aluminium sheets received from Kumar Traders. Stock will be three hundred twenty. Should I save this?");
    await vc.typeInstead("yes");
    expect(al(store)).toBe(320);
    expect(vc.getSnapshot().state).toBe("SAVED");
    expect(store.events()[0]).toMatchObject({ confirmation_outcome: "confirmed" });
    expect(store.events()[0].final_values?.quantity).toBe(200);
  });

  it("correction 'no, one fifty' re-reads and still needs yes", async () => {
    const { store, vc } = setup();
    await vc.typeInstead("200 rivets received");
    await vc.typeInstead("no, one fifty");
    expect(vc.getSnapshot().state).toBe("CONFIRMING");
    expect(vc.getSnapshot().reply).toMatch(/^One hundred fifty M6 rivets received/);
    expect(riv(store)).toBe(800);
    vc.confirm();
    expect(riv(store)).toBe(950);
    expect(store.events()[0]).toMatchObject({ confirmation_outcome: "corrected" });
  });
});

describe("roles", () => {
  it("staff cannot log a supplier delay", async () => {
    const { store, vc } = setup("staff");
    await vc.typeInstead("Kumar Traders sheets 3 days late");
    expect(vc.getSnapshot().reply).toBe(ROLE_DENIED_MESSAGE);
    expect(store.state.purchase_orders[0].expected_date).toBe("2026-11-30");
  });
  it("production can log material used", async () => {
    const { vc } = setup("production");
    await vc.typeInstead("used 40 aluminium sheets");
    expect(vc.getSnapshot().state).toBe("CONFIRMING");
  });
});

describe("low confidence keeps input", () => {
  it("garbled input asks again and keeps unsent input", async () => {
    const { vc } = setup();
    await vc.typeInstead("hmm the blue thing");
    const s = vc.getSnapshot();
    expect(s.state).toBe("ERROR");
    expect(s.reply).toBe("I didn't catch that. Please say the quantity again.");
    expect(s.unsentInput).toBe("hmm the blue thing");
  });
  it("extractor failure falls back to local and still works", async () => {
    const store = new AppStore(new MemoryRepository());
    const vc = new VoiceController(store, async () => { throw new Error("network"); });
    await vc.typeInstead("200 rivets received");
    expect(vc.getSnapshot().state).toBe("CONFIRMING");
    expect(vc.getSnapshot().notice).toMatch(/offline extractor/);
  });
});

describe("demo flow end to end (section 8)", () => {
  it("delay → risk → options → approve A → all green", async () => {
    const { store, vc } = setup();
    await vc.submit("Two hundred M6 rivets received from Kumar Traders.", { engine: "scripted" });
    await vc.submit("yes", { engine: "scripted" });
    expect(riv(store)).toBe(1000);

    await vc.submit("Aluminium sheets will arrive three days late.", { engine: "scripted" });
    const r = vc.getSnapshot().reply!;
    expect(r).toMatch(/ORD-104/);
    expect(r).toMatch(/ORD-107/);
    expect(r).toMatch(/shortfall is one hundred eighty/);
    expect(r).toMatch(/Want recovery options\?$/);
    expect(vc.getSnapshot().awaiting).toBe("offer_recovery");

    await vc.submit("yes", { engine: "scripted" });
    expect(vc.getSnapshot().reply).toMatch(/^Option A\. Buy one hundred eighty sheets/);
    expect(vc.getSnapshot().reply).toMatch(/Option B\./);

    await vc.submit("option A", { engine: "scripted" });
    expect(store.risk().at_risk_order_ids).toEqual([]);
    expect(store.decisions()[0]).toMatchObject({ option_id: "A", outcome: "approved" });
    expect(store.events().every((e) => e.stt_engine === "scripted" && e.source === "demo")).toBe(true);
  });
});

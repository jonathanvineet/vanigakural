import { describe, expect, it, vi } from "vitest";
import { MemoryRepository } from "@/data/repositories";
import { AppStore } from "@/data/store";
import { VoiceController, localExtractor } from "./controller";
import { DEMO_STEPS, runDemoStep } from "./demo";
import { encodeWav } from "./wav";

describe("key-free delivery flow", () => {
  it("runs the full demo using only local extraction", async () => {
    const store = new AppStore(new MemoryRepository());
    const online = vi.fn(localExtractor);
    const controller = new VoiceController(store, online);
    for (let i = 0; i < DEMO_STEPS.length; i++) {
      await runDemoStep(controller, i);
      if (i === 2) {
        expect(store.risk().at_risk_order_ids).toHaveLength(2);
        expect(store.risk().warning_lead_days).toBe(4);
        expect(store.risk().materials[0].shortfall).toBe(180);
      }
    }
    expect(online).not.toHaveBeenCalled();
    expect(store.events().map((event) => event.stt_engine)).toEqual(Array(5).fill("scripted"));
    expect(store.risk().at_risk_order_ids).toEqual([]);
    expect(store.decisions()[0].option_id).toBe("A");
  });

  it("retains transcription provenance on edit and only saves the confirmed values", async () => {
    const store = new AppStore(new MemoryRepository());
    const controller = new VoiceController(store);
    await controller.submit("200 M6 rivets received", { engine: "wispr", wispr_id: "test-id" });
    controller.editTranscript("150 M6 rivets received");
    await controller.resubmitEdited();
    expect(store.state.materials[1].on_hand).toBe(800);
    controller.confirm();
    expect(store.state.materials[1].on_hand).toBe(950);
    expect(store.events()[1]).toMatchObject({
      raw_transcript: "200 M6 rivets received", edited_transcript: "150 M6 rivets received",
      wispr_id: "test-id", stt_engine: "wispr", final_values: { quantity: 150 },
    });
  });

  it("updates the matching PO for a confirmed future receipt", async () => {
    const store = new AppStore(new MemoryRepository());
    const controller = new VoiceController(store);
    await controller.typeInstead("நாளைக்கு 50 sheets வரும்");
    expect(store.state.purchase_orders[0].quantity).toBe(200);
    controller.confirm();
    expect(store.state.materials[0].on_hand).toBe(120);
    expect(store.state.purchase_orders[0]).toMatchObject({ quantity: 50, expected_date: "2026-11-27" });
  });

  it("clears a pending update when the demo is reset", async () => {
    const store = new AppStore(new MemoryRepository());
    const controller = new VoiceController(store);
    await controller.typeInstead("200 M6 rivets received");
    controller.reset();
    store.reset();
    controller.confirm();
    expect(store.events()).toEqual([]);
    expect(store.state.materials[1].on_hand).toBe(800);
  });
});

it("encodes mono PCM16 WAV with the expected sample rate and clipping", () => {
  const wav = encodeWav(new Float32Array([-2, 0, 2]), 16_000);
  const header = new DataView(wav);
  expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
  expect(header.getUint16(22, true)).toBe(1);
  expect(header.getUint32(24, true)).toBe(16_000);
  expect(header.getUint16(34, true)).toBe(16);
  expect(header.getUint32(40, true)).toBe(6);
  expect([44, 46, 48].map((offset) => header.getInt16(offset, true))).toEqual([-32768, 0, 32767]);
});

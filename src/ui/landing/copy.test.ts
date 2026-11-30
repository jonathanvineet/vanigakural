import { describe, expect, it } from "vitest";
import { MemoryRepository } from "@/data/repositories";
import { AppStore } from "@/data/store";
import { createPrecastSeed } from "@/data/precast/seed";
import { todayIso } from "@/data/clock";
import { addDays } from "@/engine/dates";
import { VoiceController } from "@/voice/controller";
import { speechChunks } from "@/voice/speech";
import { COPY, readingScript, SPEECH_MODES, type Phrase } from "./copy";

async function run(phrase: Phrase) {
  const store = new AppStore(new MemoryRepository(createPrecastSeed));
  const controller = new VoiceController(store, undefined, phrase.role);
  if (phrase.after) await controller.submit(phrase.after, { engine: "typed" });
  await controller.submit(phrase.text, { engine: "typed" });
  return { store, snap: controller.getSnapshot(), first: store.events()[0] };
}

describe("every landing-page phrase does what the page says", () => {
  for (const mode of SPEECH_MODES) {
    for (const phrase of mode.phrases) {
      it(`${mode.label}: ${phrase.after ? `${phrase.after} → ` : ""}${phrase.text}`, async () => {
        const { store, snap, first } = await run(phrase);
        switch (phrase.outcome) {
          case "receipt":
            expect(snap.state).toBe("CONFIRMING");
            expect(snap.pending?.event).toMatchObject({ event_type: "stock_received", date: todayIso() });
            break;
          case "receiptTomorrow":
            expect(snap.state).toBe("CONFIRMING");
            expect(snap.pending?.event).toMatchObject({ event_type: "stock_received", date: addDays(todayIso(), 1) });
            break;
          case "delay": {
            expect(first.extracted.event_type).toBe("supplier_delay");
            const risk = store.risk();
            expect(risk.at_risk_order_ids).toHaveLength(2);
            expect(risk.materials.find((m) => m.shortfall > 0)?.shortfall).toBe(5040);
            break;
          }
          case "query":
            expect(snap.state).toBe("SAVED");
            expect(first.extracted.event_type).toBe("query");
            break;
          case "confirm":
            expect(snap.state).toBe("SAVED");
            expect(first.confirmation_outcome).toBe("confirmed");
            break;
          case "correct":
            expect(snap.state).toBe("CONFIRMING");
            expect(snap.pending?.event.quantity).toBe(350);
            expect(first.final_values).toBeNull();
            break;
        }
      });
    }
  }
});

describe("landing copy", () => {
  it("has the same structure in every language", () => {
    const shape = (v: unknown): unknown => Array.isArray(v) ? v.map(shape) : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v;
    expect(shape(COPY.ta)).toEqual(shape(COPY.en));
    expect(shape(COPY.hi)).toEqual(shape(COPY.en));
  });

  it("read-aloud never sends more than 35 words in one utterance", () => {
    for (const copy of Object.values(COPY)) {
      const chunks = readingScript(copy).flatMap((s) => speechChunks(s));
      expect(chunks.length).toBeGreaterThan(10);
      expect(chunks.every((c) => c.split(/\s+/).length <= 35)).toBe(true);
    }
  });
});

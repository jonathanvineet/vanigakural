import { expect, it } from "vitest";
import { MemoryRepository } from "@/data/repositories";
import { AppStore } from "@/data/store";
import { extractLocal } from "@/nlu/extractLocal";
import { VoiceController } from "./controller";
import { matchingVoice } from "./languages";

it.each([
  ["குமார் டிரேடர்ஸ் ௫௦ அலுமினியத் தகடுகள் வந்தன", "stock_received", 50, null, "2026-11-26", "kumar_traders"],
  ["कल ५० एल्यूमिनियम शीट आएँगी", "stock_received", 50, null, "2026-11-27", null],
  ["कल पचास एल्यूमिनियम शीट आई", "stock_received", 50, null, "2026-11-25", null],
  ["कुमार ट्रेडर्स से ५० एल्यूमिनियम शीट ५ दिसंबर को आएँगी", "stock_received", 50, null, "2026-12-05", "kumar_traders"],
  ["innaiki 50 sheets vandhuchu", "stock_received", 50, null, "2026-11-26", null],
  ["M6 rivets do sau aaye", "stock_received", 200, null, "2026-11-26", null],
  ["அலுமினியம் மூன்று நாட்கள் தாமதம்", "supplier_delay", null, 3, null, null],
  ["कुमार ट्रेडर्स की शीट तीन दिनों की देरी से आएगी", "supplier_delay", null, 3, null, "kumar_traders"],
])("extracts %s", (text, event_type, quantity, delay_days, date, supplier) => {
  expect(extractLocal(text)).toMatchObject({ event_type, quantity, delay_days, date, supplier });
});

it("keeps a Tamil transcript intact and saves a Hindi correction only after explicit confirmation", async () => {
  const store = new AppStore(new MemoryRepository());
  const controller = new VoiceController(store);
  controller.setReplyLanguage("ta");
  const transcript = "௫௦ எம் ௬ ரிவெட்டுகள் வந்தன";
  await controller.typeInstead(transcript);
  expect(controller.getSnapshot().reply).toContain("50 எம்6 ரிவெட்டுகள்");
  expect(store.events()[0].raw_transcript).toBe(transcript);
  controller.setReplyLanguage("hi");
  await controller.typeInstead("नहीं, पंद्रह");
  expect(controller.getSnapshot().reply).toContain("15 एम6 रिवेट");
  expect(store.state.materials[1].on_hand).toBe(800);
  await controller.typeInstead("हाँ।");
  expect(store.state.materials[1].on_hand).toBe(815);
  expect(controller.getSnapshot().reply).toContain("सहेज दिया");
});

it("does not save on a phrase starting with yes that contains a contradictory quantity", async () => {
  const store = new AppStore(new MemoryRepository());
  const controller = new VoiceController(store);
  await controller.typeInstead("50 rivets received");
  await controller.typeInstead("ஆம் 300 வேண்டாம்");
  expect(store.state.materials[1].on_hand).toBe(800);
});

it("reads translated risk and recovery options using the engine's outcomes", async () => {
  const store = new AppStore(new MemoryRepository());
  const controller = new VoiceController(store);
  controller.setReplyLanguage("hi");
  await controller.typeInstead("कुमार ट्रेडर्स की शीट तीन दिनों की देरी से आएगी");
  expect(controller.getSnapshot().reply).toContain("180");
  await controller.typeInstead("हाँ");
  expect(controller.getSnapshot().reply).toContain("वैकल्पिक सप्लायर से खरीद");
  await controller.typeInstead("विकल्प ए");
  expect(store.risk().at_risk_order_ids).toEqual([]);
});

it("only chooses voices in the requested language and prefers the exact locale", () => {
  const english = { lang: "en-IN" } as SpeechSynthesisVoice;
  const tamil = { lang: "ta-LK" } as SpeechSynthesisVoice;
  const indianTamil = { lang: "ta-IN" } as SpeechSynthesisVoice;
  expect(matchingVoice([english, tamil, indianTamil], "ta")).toBe(indianTamil);
  expect(matchingVoice([english, tamil], "ta")).toBe(tamil);
  expect(matchingVoice([english], "hi")).toBeUndefined();
});

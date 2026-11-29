import { expect, it } from "vitest";
import { speechChunks } from "./speech";
import { AppStore } from "@/data/store";
import { MemoryRepository } from "@/data/repositories";
import { VoiceController } from "./controller";

const words = (s: string) => s.split(/\s+/).length;

it("keeps short replies as one utterance", () => {
  expect(speechChunks("Saved. M6 rivets stock is now one thousand.")).toEqual(["Saved. M6 rivets stock is now one thousand."]);
});

it("splits at sentence ends and never exceeds the word cap", () => {
  const text = Array(6).fill("This sentence has exactly eight words in it.").join(" ");
  const chunks = speechChunks(text, 20);
  expect(chunks).toHaveLength(3);
  expect(chunks.every((c) => words(c) <= 20)).toBe(true);
  expect(chunks.join(" ")).toBe(text);
});

it("hard-splits a single overlong sentence", () => {
  const chunks = speechChunks(Array(50).fill("word").join(" "), 35);
  expect(chunks.map(words)).toEqual([35, 15]);
});

it("splits Hindi at the danda", () => {
  expect(speechChunks("खतरे में ऑर्डर: ORD-104। 180 शीट कम हैं।", 4)).toEqual(["खतरे में ऑर्डर: ORD-104।", "180 शीट कम हैं।"]);
});

it("the recovery options reply fits the cap once chunked", async () => {
  const store = new AppStore(new MemoryRepository());
  const vc = new VoiceController(store);
  await vc.typeInstead("Aluminium sheets will arrive three days late");
  vc.readOptions();
  const reply = vc.getSnapshot().reply!;
  expect(words(reply)).toBeGreaterThan(35);
  expect(speechChunks(reply).every((c) => words(c) <= 35)).toBe(true);
});

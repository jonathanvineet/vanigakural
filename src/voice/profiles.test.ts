import { expect, it, vi } from "vitest";
import { MemoryRepository } from "@/data/repositories";
import { AppStore } from "@/data/store";
import { VoiceController } from "./controller";
import { recognitionMode } from "./languages";
import { detectSpeechMode, learnFrom, loadSpeakerProfiles, newSpeaker, PROFILE_STORAGE_KEY, suggestedInput } from "./profiles";

it.each([
  ["குமார் டிரேடர்ஸ் 50 M6 rivets நேற்று வந்தன", "ta", "ta"],
  ["naalai 50 aluminium sheets will arrive", "en", "tanglish"],
  ["कल M6 rivets आएंगे", "hi-IN", "hi"],
  ["कल sheets delivery will arrive", "hi", "hinglish"],
  ["M6 rivets arrived today", "en", "en"],
  ["M6 rivets", "en", null],
  ["हाँ", "hi", null],
  ["நேற்று கலந்தது कल आए", "ta", null],
] as const)("detects speech mode for %s", (text, provider, mode) => {
  expect(detectSpeechMode(text, provider)).toBe(mode);
});

it("learns a first preference and suggests a subsequent change only after three matching samples", () => {
  const first = newSpeaker("meena", "Meena");
  const tamil = learnFrom(learnFrom(learnFrom(first, "ta"), "ta"), "ta");
  expect(tamil.usual).toBe("ta");
  expect(first.samples).toEqual([]);
  const switchedOnce = learnFrom(tamil, "hi");
  expect(suggestedInput(switchedOnce)).toBeUndefined();
  const moreHindi = learnFrom(learnFrom(switchedOnce, "hi"), "hi");
  expect(moreHindi.usual).toBe("ta");
  expect(suggestedInput(moreHindi)).toBe("hi");
  expect(moreHindi.samples).toHaveLength(5);
  expect(learnFrom({ ...tamil, input: "hi" }, "hi").samples).toEqual(tamil.samples);
});

it("restores separate profiles and migrates the prior language settings", () => {
  const state = { active: "ravi", profiles: [newSpeaker("meena", "Meena"), { ...newSpeaker("ravi", "Ravi"), reply: "hi" }] };
  const storage = { getItem: (key: string) => key === PROFILE_STORAGE_KEY ? JSON.stringify(state) : null };
  expect(loadSpeakerProfiles(storage)).toEqual(state);
  const previous = new Map([["supplyguard.speech.input", "tanglish"], ["supplyguard.speech.reply", "ta"]]);
  const legacy = loadSpeakerProfiles({ getItem: (key) => previous.get(key) ?? null });
  expect(legacy.profiles[0]).toMatchObject({ input: "auto", usual: "tanglish", reply: "ta" });
});

it("uses the learned browser locale and keeps the multilingual Wispr shortlist open", () => {
  expect(recognitionMode({ mode: "auto", usual: "hinglish" })).toEqual({ locale: "hi-IN", hints: ["hi", "en", "ta"] });
  expect(recognitionMode({ mode: "ta" }).hints).toEqual(["ta"]);
});

it("learns from a confirmed speech update, but skips confirmation, correction, typed and scripted input", async () => {
  const controller = new VoiceController(new AppStore(new MemoryRepository()));
  const onUsableSpeech = vi.fn();
  const meta = { engine: "wispr", detected_language: "ta", onUsableSpeech } as const;
  const update = "நேற்று 50 rivets வந்தன";
  await controller.submit(update, meta);
  expect(onUsableSpeech).not.toHaveBeenCalled();
  await controller.submit("ஆம்", meta);
  expect(onUsableSpeech).toHaveBeenCalledExactlyOnceWith(update, "ta");
  await controller.submit(update, meta);
  await controller.submit("இல்லை 15", meta);
  await controller.submit("ஆம்", meta);
  await controller.submit(update, { ...meta, engine: "typed" });
  controller.confirm();
  await controller.submit(update, { ...meta, engine: "scripted" });
  controller.confirm();
  expect(onUsableSpeech).toHaveBeenCalledTimes(1);
});

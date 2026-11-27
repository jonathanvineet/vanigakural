"use client";
// Real useVoiceSession(). Same signature as src/mocks/useMockVoiceSession.ts.
// M1: typed input only. M2 wires startTalking/stopTalking to mic capture → Wispr Flow → fallback chain.
import { useEffect, useSyncExternalStore } from "react";
import type { Role, VoiceSession } from "@/contracts";
import { AppStore } from "@/data/store";
import { createRepository } from "@/data/repositories";
import { VoiceController } from "./controller";

let singleton: { store: AppStore; controller: VoiceController } | null = null;
/** One store + controller per browser tab. */
export function getApp() {
  if (!singleton) {
    const store = new AppStore(createRepository());
    singleton = { store, controller: new VoiceController(store) };
  }
  return singleton;
}

export function useVoiceSession(initialRole?: Role): VoiceSession & {
  awaiting: ReturnType<VoiceController["getSnapshot"]>["awaiting"];
  resubmitEdited(): void;
} {
  const { controller: c } = getApp();
  const s = useSyncExternalStore(c.subscribe, c.getSnapshot, c.getSnapshot);
  useEffect(() => { if (initialRole) c.setRole(initialRole); }, [c, initialRole]);
  return {
    ...s,
    startTalking: () => c.setNotice("Voice input arrives in M2. Type instead for now."),
    stopTalking: () => {},
    confirm: () => c.confirm(),
    reject: () => c.reject(),
    correct: (t) => c.correct(t),
    editTranscript: (t) => c.editTranscript(t),
    typeInstead: (t) => void c.typeInstead(t),
    retry: () => void c.retry(),
    setRole: (r) => c.setRole(r),
    resubmitEdited: () => void c.resubmitEdited(),
  };
}

/** Selectors + owner commands for the UI. Re-renders on any store change. */
export function useAppStore() {
  const { store, controller } = getApp();
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return {
    selectors: store.selectors,
    decisions: store.decisions(),
    approveOption: (id: "A" | "B") => controller.approveOption(id),
    rejectOption: (id: "A" | "B") => controller.rejectOption(id),
    readOptions: () => controller.readOptions(),
    resetDemo: () => { store.reset(); controller.setState("IDLE", { reply: null, pending: null, awaiting: null, error: null, transcript: null }); },
    exportJson: () => store.exportJson(),
  };
}

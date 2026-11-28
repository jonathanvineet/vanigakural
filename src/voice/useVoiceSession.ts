"use client";
// Real useVoiceSession(). Same signature as src/mocks/useMockVoiceSession.ts.
import { useEffect, useSyncExternalStore } from "react";
import type { Role, VoiceSession } from "@/contracts";
import { AppStore } from "@/data/store";
import { createRepository } from "@/data/repositories";
import { VoiceController, type TranscriptMeta } from "./controller";
import { VoiceCapture } from "./capture";
import { extractWithFallback } from "./extractor";
import type { RecognitionSettings, ReplyLanguage } from "./languages";

let singleton: { store: AppStore; controller: VoiceController; capture: VoiceCapture } | null = null;
/** One store + controller per browser tab. */
export function getApp() {
  if (!singleton) {
    const store = new AppStore(createRepository());
    const controller = new VoiceController(store, extractWithFallback);
    singleton = { store, controller, capture: new VoiceCapture(controller) };
  }
  return singleton;
}

export function useVoiceSession(initialRole?: Role, recognition?: RecognitionSettings, observeSpeech?: TranscriptMeta["onUsableSpeech"]): VoiceSession & {
  awaiting: ReturnType<VoiceController["getSnapshot"]>["awaiting"];
  resubmitEdited(): void;
  startBrowserSpeech(): void;
  cancelTalking(): void;
  replyLanguage: ReplyLanguage;
  setReplyLanguage(language: ReplyLanguage): void;
} {
  const { controller: c, capture } = getApp();
  const s = useSyncExternalStore(c.subscribe, c.getSnapshot, c.getSnapshot);
  useEffect(() => { if (initialRole) c.setRole(initialRole); }, [c, initialRole]);
  return {
    ...s,
    startTalking: () => void capture.start(false, recognition, observeSpeech),
    stopTalking: () => capture.stop(),
    startBrowserSpeech: () => void capture.start(true, recognition, observeSpeech),
    setReplyLanguage: (language) => c.setReplyLanguage(language),
    cancelTalking: () => { capture.cancel(); c.setState(c.getSnapshot().pending ? "CONFIRMING" : "IDLE", { notice: null, error: null }); },
    confirm: () => c.confirm(),
    reject: () => c.reject(),
    correct: (t) => c.correct(t),
    editTranscript: (t) => c.editTranscript(t),
    typeInstead: (t) => { capture.cancel(); c.setNotice(null); void c.typeInstead(t); },
    retry: () => void capture.retry(recognition),
    setRole: (r) => { if (r !== c.getSnapshot().role) capture.cancel(); c.setRole(r); },
    resubmitEdited: () => void c.resubmitEdited(),
  };
}

/** Selectors + owner commands for the UI. Re-renders on any store change. */
export function useAppStore() {
  const { store, controller, capture } = getApp();
  useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion);
  return {
    selectors: store.selectors,
    decisions: store.decisions(),
    approveOption: (id: "A" | "B") => controller.approveOption(id),
    rejectOption: (id: "A" | "B") => controller.rejectOption(id),
    readOptions: () => controller.readOptions(),
    resetDemo: () => { capture.cancel(); controller.reset(); store.reset(); },
    exportJson: () => store.exportJson(),
  };
}

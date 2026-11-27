"use client";
// MOCK of useVoiceSession(). Same signature as the real hook (src/contracts/voice.ts).
// Simulates LISTENING → TRANSCRIBING → EXTRACTING → CONFIRMING with a fake level meter.
// Engine chip is "scripted" so it is never mislabelled as Wispr.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PendingEvent, Role, Transcript, VoiceSession, VoiceState } from "@/contracts";

const CANNED: { transcript: string; pending: PendingEvent } = {
  transcript: "Two hundred M6 rivets received from Kumar Traders.",
  pending: {
    event: {
      event_type: "stock_received", material: "m6_rivet", quantity: 200, unit: "units", supplier: "kumar_traders",
      order_id: null, date: "2026-11-26", delay_days: null, confirmation: null, language_detected: "en", confidence: 0.95, needs_clarification: [],
    },
    readback: "Two hundred M6 rivets received from Kumar Traders. Stock will be one thousand. Should I save this?",
    requires_confirmation: true,
  },
};

export function useMockVoiceSession(initialRole: Role = "owner"): VoiceSession {
  const [state, setState] = useState<VoiceState>("IDLE");
  const [role, setRole] = useState<Role>(initialRole);
  const [level, setLevel] = useState(0);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [pending, setPending] = useState<PendingEvent | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (state !== "LISTENING") return void setLevel(0);
    const id = setInterval(() => setLevel(0.05 + Math.random() * 0.5), 80);
    return () => clearInterval(id);
  }, [state]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  const runPipeline = useCallback((text: string, engine: Transcript["engine"]) => {
    setTranscript({ raw_text: text, edited_text: null, engine, latency_ms: null, detected_language: "en", wispr_id: null });
    setState("EXTRACTING");
    later(400, () => {
      setPending(CANNED.pending);
      setReply(CANNED.pending.readback);
      setState("CONFIRMING");
    });
  }, []);

  return {
    state, role, level, tooQuiet: state === "LISTENING" && level < 0.08,
    transcript, pending, reply, notice: "Mock voice session (no real STT)", error: null, unsentInput: null,
    startTalking: () => { setPending(null); setReply(null); setState("LISTENING"); },
    stopTalking: () => { setState("TRANSCRIBING"); later(600, () => runPipeline(CANNED.transcript, "scripted")); },
    confirm: () => { setReply("Saved."); setPending(null); setState("SAVED"); },
    reject: () => { setReply("Okay, not saved."); setPending(null); setState("REJECTED"); },
    correct: (t) => runPipeline(t, "typed"),
    editTranscript: (t) => setTranscript((p) => (p ? { ...p, edited_text: t } : p)),
    typeInstead: (t) => runPipeline(t, "typed"),
    retry: () => setState("IDLE"),
    setRole,
  };
}

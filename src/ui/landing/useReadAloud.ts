"use client";
// Read text aloud with the device's own voices, one ≤35-word utterance at a time.
import { useCallback, useEffect, useRef, useState } from "react";
import { matchingVoice, type ReplyLanguage } from "@/voice/languages";
import { speechChunks } from "@/voice/speech";

export type ReadState =
  | { status: "idle" }
  | { status: "reading"; id: string; part: number; total: number }
  | { status: "missing"; language: ReplyLanguage }
  | { status: "unsupported" };

export function useReadAloud() {
  const [state, setState] = useState<ReadState>({ status: "idle" });
  const run = useRef(0);

  // Voices load asynchronously in Chrome; touching getVoices() early starts the load.
  useEffect(() => {
    const counter = run; // a plain counter, not a DOM node
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    synth?.getVoices();
    const onChange = () => synth?.getVoices();
    synth?.addEventListener?.("voiceschanged", onChange);
    return () => {
      synth?.removeEventListener?.("voiceschanged", onChange);
      counter.current++;
      synth?.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    run.current++;
    window.speechSynthesis?.cancel();
    setState({ status: "idle" });
  }, []);

  /** Read `texts` in order in `language`. `id` tells the UI which button is reading. */
  const read = useCallback((id: string, texts: string[], language: ReplyLanguage) => {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return setState({ status: "unsupported" });
    const voice = matchingVoice(synth.getVoices(), language);
    if (!voice) return setState({ status: "missing", language });
    const parts = texts.flatMap((text) => speechChunks(text));
    const token = ++run.current;
    synth.cancel();
    const speak = (index: number) => {
      if (token !== run.current) return;
      if (index >= parts.length) return setState({ status: "idle" });
      setState({ status: "reading", id, part: index + 1, total: parts.length });
      const utterance = new SpeechSynthesisUtterance(parts[index]);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onend = () => speak(index + 1);
      utterance.onerror = (event) => {
        if (token === run.current && event.error !== "interrupted" && event.error !== "canceled") setState({ status: "idle" });
      };
      synth.speak(utterance);
    };
    speak(0);
  }, []);

  return { state, read, stop };
}

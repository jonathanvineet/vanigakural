// FROZEN after M0. useVoiceSession() is the single seam between P1 (voice/nlu/engine) and P2 (ui).
import type { ExtractedEvent, LoggedEvent, Role, SttEngine } from "./event";
import type { RecoveryOption, RiskResult, Order, Material } from "./domain";

export type VoiceState =
  | "IDLE"
  | "LISTENING"
  | "TRANSCRIBING"
  | "EXTRACTING"
  | "CONFIRMING"
  | "SAVED"
  | "REJECTED"
  | "ERROR";

export type UiLanguage = "en" | "ta" | "hi";

export interface Transcript {
  /** Text exactly as the STT engine (or typist/script) produced it. Never altered. */
  raw_text: string;
  /** User-edited version, if any. */
  edited_text: string | null;
  engine: SttEngine;
  latency_ms: number | null;
  detected_language: string | null;
  wispr_id: string | null;
}

export interface PendingEvent {
  event: ExtractedEvent;
  /** Full readback with numbers as words, ≤ ~35 words to speak. */
  readback: string;
  /** Stock/usage quantities always require confirmation. */
  requires_confirmation: boolean;
}

export interface VoiceError {
  code: "stt_failed" | "extract_failed" | "network" | "mic_denied" | "low_confidence" | "role_denied";
  message: string;
  retryable: boolean;
}

export interface VoiceSession {
  state: VoiceState;
  role: Role;
  /** 0..1 RMS level for the meter. */
  level: number;
  tooQuiet: boolean;
  transcript: Transcript | null;
  pending: PendingEvent | null;
  /** Text to speak + show for the latest assistant reply. */
  reply: string | null;
  /** Visible notice, e.g. "Wispr Flow unavailable, using browser speech". */
  notice: string | null;
  error: VoiceError | null;
  /** Raw input preserved across failures; never dropped. */
  unsentInput: string | null;

  startTalking(): void;
  stopTalking(): void;
  confirm(): void;
  reject(): void;
  correct(text: string): void;
  editTranscript(text: string): void;
  typeInstead(text: string): void;
  retry(): void;
  setRole(role: Role): void;
}

/** Typed read-only selectors P2 renders from. Mocked in src/mocks first. */
export interface Selectors {
  getRiskSummary(): RiskResult;
  getOrders(): Order[];
  getMaterials(): Material[];
  getRecoveryOptions(): RecoveryOption[];
  getEventLog(): LoggedEvent[];
}

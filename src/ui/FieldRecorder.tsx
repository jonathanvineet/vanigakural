"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { ExtractedEvent, VoiceState } from "@/contracts";
import { todayIso } from "@/data/clock";
import { createPrecastSeed, PRECAST_FACTORY } from "@/data/precast/seed";
import { factoryDictionary } from "@/nlu/catalog";
import { extractLocal } from "@/nlu/extractLocal";
import { findNumbers, tokenize } from "@/nlu/numbers";
import { useConnection } from "@/pwa/connection";
import { PwaControls } from "@/pwa/PwaControls";
import { workspaceRequest, WorkspaceError } from "@/shared/client";
import { canApply, correctedEvent, submission, type Actor, type Entry, type Submission } from "@/shared/contracts";
import { VoiceCapture } from "@/voice/capture";
import type { TranscriptMeta } from "@/voice/controller";
import { INPUT_LANGUAGES, matchingVoice, REPLY_LANGUAGES, type InputMode, type ReplyLanguage } from "@/voice/languages";
import { detectSpeechMode, learnFrom, loadSpeakerProfiles, newSpeaker, PROFILE_STORAGE_KEY, suggestedInput } from "@/voice/profiles";
import { localizedReadback, phrase } from "@/voice/replies";
import { ThemeSwitch } from "@/ui/ThemeSwitch";

const seed = createPrecastSeed();
const actorKey = "sg.field.actor";
const key = (actor: Actor, name: string) => `sg.field.${actor.id}.${name}`;
type Draft = { update: Submission; event: ExtractedEvent; review: boolean };
const label = (entry: Entry) => entry.outcome === "saved" ? "Saved" : entry.outcome === "discarded" ? "Discarded" : "Sent for review";

function readQueue(actor: Actor) {
  const raw: unknown = JSON.parse(localStorage.getItem(key(actor, "outbox")) ?? "[]");
  return Array.isArray(raw) ? raw.flatMap((item) => {
    const result = submission.safeParse(item);
    return result.success ? [result.data] : [];
  }) : [];
}

export function FieldRecorder() {
  const online = useConnection();
  const [actor, setActor] = useState<Actor | null>(null);
  const [ready, setReady] = useState(false);
  const [invite, setInvite] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [typeOpen, setTypeOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>("IDLE");
  const [retryAudio, setRetryAudio] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [quiet, setQuiet] = useState(false);
  const [queued, setQueued] = useState<Submission[]>([]);
  const [profiles, setProfiles] = useState(() => {
    try { return loadSpeakerProfiles(window.localStorage); } catch { return loadSpeakerProfiles(); }
  });
  const [speakerName, setSpeakerName] = useState("");
  const profile = profiles.profiles.find((item) => item.id === profiles.active)!;
  const sending = useRef(false);
  const speakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTranscript = useRef<(text: string, meta: TranscriptMeta) => void>(() => {});
  const captureNotice = useRef<string | null>(null);
  const [capture] = useState(() => {
    const reportNotice = (message: string | null) => { captureNotice.current = message; setNotice(message); };
    return new VoiceCapture({
      setLevel: (_, isQuiet) => setQuiet(isQuiet),
      setState: (state, extra) => {
        setVoiceState(state);
        if (extra && "notice" in extra) reportNotice(extra.notice ?? null);
        if (extra && "error" in extra) {
          setError(extra.error?.message ?? "");
          setRetryAudio(Boolean(extra.error?.retryable));
        }
      },
      getSnapshot: () => ({ notice: captureNotice.current }),
      setNotice: reportNotice,
      speechDictionary: () => factoryDictionary(seed),
      submit: async (text, meta) => onTranscript.current(text, meta),
      retry: () => setError("Record again or type the update."),
    });
  });

  useEffect(() => {
    let live = true;
    const code = new URL(window.location.href).hash.replace(/^#join=/, "");
    if (/^[a-f0-9]{48}$/.test(code)) setInvite(code);
    try {
      const saved = JSON.parse(localStorage.getItem(actorKey) ?? "null") as Actor | null;
      if (saved && saved.role !== "owner") {
        const restored = localStorage.getItem(key(saved, "draft")) ?? "";
        setActor(saved); setTyped(restored); setTypeOpen(Boolean(restored)); setQueued(readQueue(saved));
      }
    } catch { /* Server enrollment is still available. */ }
    void workspaceRequest<{ actor: Actor }>().then(({ actor: current }) => {
      if (!live) return;
      if (current.role === "owner") { setActor(null); return; }
      setActor(current);
      try { localStorage.setItem(actorKey, JSON.stringify(current)); setQueued(readQueue(current)); } catch { /* Keep online use available. */ }
    }).catch((failure) => {
      if (live && failure instanceof WorkspaceError && failure.status === 401) setActor(null);
    }).finally(() => { if (live) setReady(true); });
    return () => { live = false; capture.cancel(); if (speakTimer.current) clearTimeout(speakTimer.current); window.speechSynthesis?.cancel(); };
  }, [capture]);

  useEffect(() => {
    try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profiles)); } catch { /* In-memory preferences. */ }
  }, [profiles]);

  const flush = useCallback(async (current: Actor) => {
    if (sending.current || !navigator.onLine) return;
    sending.current = true;
    let update: Submission | undefined;
    try {
      while ((update = readQueue(current)[0])) {
        const { entry } = await workspaceRequest<{ entry: Entry }>({ task: "send", actorId: current.id, update });
        const remaining = readQueue(current).filter((item) => item.id !== entry.id);
        localStorage.setItem(key(current, "outbox"), JSON.stringify(remaining));
        setQueued(remaining); setStatus(label(entry));
      }
    } catch (failure) {
      if (update) setStatus("Waiting to sync");
      if (failure instanceof WorkspaceError && failure.status < 500) setError(failure.message);
    } finally { sending.current = false; }
  }, []);

  useEffect(() => {
    if (!online || !actor) return;
    const retry = () => { if (document.visibilityState === "visible") void flush(actor); };
    retry();
    const timer = window.setInterval(retry, 8000);
    document.addEventListener("visibilitychange", retry);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", retry); };
  }, [actor, online, flush]);

  function speak(message: string) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
    const locale = REPLY_LANGUAGES[profile.reply].locale;
    const voice = matchingVoice(window.speechSynthesis.getVoices(), profile.reply);
    if (!voice && profile.reply !== "en") return;
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = locale;
    if (voice) utterance.voice = voice;
    window.speechSynthesis.cancel();
    if (speakTimer.current) clearTimeout(speakTimer.current);
    window.speechSynthesis.speak(utterance);
    speakTimer.current = setTimeout(() => window.speechSynthesis.cancel(), 12_000);
  }

  function save(update: Submission, action: Submission["action"]) {
    if (!actor) return;
    const item = { ...update, action };
    setError("");
    try {
      const current = readQueue(actor);
      const next = current.some(({ id }) => id === item.id) ? current : [...current, item];
      localStorage.setItem(key(actor, "outbox"), JSON.stringify(next));
      localStorage.removeItem(key(actor, "draft"));
      setQueued(next); setDraft(null); setTyped(""); setTypeOpen(false); setStatus("Waiting to sync");
      void flush(actor);
    } catch {
      setError("This browser could not store the update. Keep this screen open and try again.");
    }
  }

  function updateTyped(value: string) {
    setTyped(value);
    if (actor) {
      try { localStorage.setItem(key(actor, "draft"), value); } catch { /* Keep the draft visible. */ }
    }
  }

  function analyze(text: string, source: Submission["source"], previous?: Draft) {
    if (!actor || !text.trim()) return;
    const parsed = extractLocal(text, todayIso(), seed);
    const review = !canApply(parsed, actor.role, seed) || parsed.event_type === "supplier_delay";
    const update: Submission = { id: previous?.update.id ?? crypto.randomUUID(), raw: previous?.update.raw ?? text.trim(),
      edited: previous ? text.trim() : null, source: previous?.update.source ?? source, action: "review", quantity: null };
    setDraft({ update, event: parsed, review }); setStatus(""); setError("");
    if (source !== "typed") {
      speak(review ? phrase(profile.reply, "Send this report for controller review?", "இந்தப் பதிவை மேற்பார்வையாளர் பார்வைக்கு அனுப்பலாமா?", "क्या यह रिपोर्ट नियंत्रक को भेज दूँ?")
        : localizedReadback(profile.reply, parsed, seed, todayIso(), false));
    }
  }

  useEffect(() => {
    onTranscript.current = (value, meta) => {
      setVoiceState("IDLE"); setNotice(null);
      const text = value.trim().slice(0, 1000);
      if (!text) return;
      const response = extractLocal(text);
      if (draft) {
        if (response.confirmation === "yes") return save(draft.update, draft.review ? "review" : "confirmed");
        if (response.confirmation === "no") return save(draft.update, "discarded");
        const tokens = tokenize(text);
        const spans = findNumbers(tokens);
        const bare = spans.length === 1 && spans[0].start === 0 && spans[0].end === tokens.length ? spans[0].value : null;
        const quantity = response.confirmation === "correction" ? response.quantity : bare;
        if (!draft.review && quantity != null && Number.isFinite(quantity) && quantity > 0 && quantity <= Number.MAX_SAFE_INTEGER) {
          const event = correctedEvent(draft.event, quantity);
          setDraft({ ...draft, event, update: { ...draft.update, quantity } });
          speak(localizedReadback(profile.reply, event, seed, todayIso(), false));
          return;
        }
      }
      const mode = detectSpeechMode(text, meta.detected_language);
      if (mode) setProfiles((current) => ({ ...current, profiles: current.profiles.map((item) =>
        item.id === profile.id ? learnFrom(item, mode) : item) }));
      analyze(text, meta.engine === "scripted" ? "typed" : meta.engine, draft ?? undefined);
    };
  });

  async function enroll(event: FormEvent) {
    event.preventDefault();
    try {
      const { actor: current } = await workspaceRequest<{ actor: Actor }>({ task: "join", code: invite.trim() });
      setActor(current); setError(""); setInvite("");
      try { localStorage.setItem(actorKey, JSON.stringify(current)); } catch { /* Online session is still usable. */ }
      window.history.replaceState(null, "", "/field");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Enrollment failed."); }
  }

  const recording = voiceState === "LISTENING";
  const busy = voiceState === "TRANSCRIBING";
  const readback = draft && (draft.review
    ? phrase(profile.reply, "Send this report for controller review?", "இந்தப் பதிவை மேற்பார்வையாளர் பார்வைக்கு அனுப்பலாமா?", "क्या यह रिपोर्ट नियंत्रक को भेज दूँ?")
    : localizedReadback(profile.reply, draft.event, seed, todayIso(), false));
  const setProfile = (change: Partial<typeof profile>) => setProfiles((current) => ({
    ...current, profiles: current.profiles.map((item) => item.id === profile.id ? { ...item, ...change } : item),
  }));
  const suggestion = suggestedInput(profile);

  return <main className="sg-shell sg-field">
    <header className="sg-field-header"><strong>Vanigakural Field</strong><div className="sg-top-end"><ThemeSwitch /><span>{online ? "Online" : "Offline"}</span></div></header>
    <h1>{actor ? "Log an update" : "Join your factory"}</h1>
    {error && <p className="sg-warning" role="alert">{error}</p>}
    {!ready && !actor ? <p role="status">Checking your session…</p> : !actor || invite ? <form className="sg-form" onSubmit={enroll}>
      <label htmlFor="field-code">Enrollment code</label>
      <input id="field-code" value={invite} onChange={(event) => setInvite(event.target.value)} autoComplete="off" required />
      <button className="sg-primary" disabled={!online}>Join factory</button>
      <p>Ask your controller for an enrollment link or code.</p>
    </form> : <>
      <p className="sg-field-place">{PRECAST_FACTORY} · {actor.name} · {actor.role === "staff" ? "Warehouse" : "Production"}</p>
      <button className={`sg-primary sg-field-record ${recording ? "sg-recording" : ""}`} disabled={busy || (!online && !recording)}
        onClick={() => {
          if (recording) { capture.stop(); return; }
          void capture.start(false, { mode: profile.input, usual: profile.usual });
        }}>
        <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
          {recording ? <rect x="7" y="7" width="10" height="10" rx="1" /> :
            <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>}
        </svg>
        {recording ? "Finish recording" : busy ? "Transcribing…" : draft ? "Speak your reply" : "Tap to talk"}
      </button>
      {recording && quiet && <p role="status">Move closer to the microphone.</p>}
      {notice && <p role="status">{notice}</p>}
      {retryAudio && online && !recording && !busy && <button onClick={() => void capture.retry({ mode: profile.input, usual: profile.usual })}>Retry recording</button>}
      {error && online && !recording && !busy && <button onClick={() => void capture.start(true, { mode: profile.input, usual: profile.usual })}>Try browser speech</button>}
      {draft && <section className="sg-field-reply" aria-label="Check your update">
        <p>{draft.update.edited ?? draft.update.raw}</p><strong lang={REPLY_LANGUAGES[profile.reply].locale}>{readback}</strong>
        <div className="sg-actions">
          <button className="sg-primary" disabled={recording || busy} onClick={() => save(draft.update, draft.review ? "review" : "confirmed")}>{draft.review ? "Send for review" : "Yes, save"}</button>
          <button disabled={recording || busy} onClick={() => save(draft.update, "discarded")}>Discard</button>
          <button disabled={recording || busy} onClick={() => { updateTyped(draft.update.edited ?? draft.update.raw); setTypeOpen(true); }}>Edit transcript</button>
          {readback && <button disabled={recording || busy} onClick={() => speak(readback)}>Listen</button>}
        </div>
      </section>}
      <div className="sg-field-status" role="status">
        {status}{queued.length > 0 && <p>{queued.length} waiting to sync. <button disabled={!online} onClick={() => void flush(actor)}>Retry sync</button></p>}
      </div>
      <details open={typeOpen} onToggle={(event) => setTypeOpen(event.currentTarget.open)}>
        <summary>{draft ? "Type a correction" : "Type instead"}</summary>
        <form className="sg-form" onSubmit={(event) => { event.preventDefault(); analyze(typed, "typed", draft ?? undefined); }}>
          <label htmlFor="field-text">Update</label>
          <input id="field-text" value={typed} maxLength={1000} onChange={(event) => updateTyped(event.target.value)} />
          <button disabled={!typed.trim() || recording || busy}>Check update</button>
        </form>
      </details>
      <details>
        <summary>Speech settings</summary>
        <div className="sg-languages">
          <label>Speaker<select value={profile.id} disabled={recording || busy || !!draft} onChange={(event) => setProfiles({ ...profiles, active: event.target.value })}>
            {profiles.profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>I speak<select value={profile.input} onChange={(event) => setProfile({ input: event.target.value as InputMode })}>
            <option value="auto">Auto detect{profile.usual ? ` · Usually ${INPUT_LANGUAGES[profile.usual].label}` : ""}</option>
            {Object.entries(INPUT_LANGUAGES).map(([id, language]) => <option key={id} value={id}>{language.label}</option>)}
          </select></label>
          <label>Reply in<select value={profile.reply} onChange={(event) => setProfile({ reply: event.target.value as ReplyLanguage })}>
            {Object.entries(REPLY_LANGUAGES).map(([id, language]) => <option key={id} value={id}>{language.label}</option>)}
          </select></label>
        </div>
        {profile.input === "auto" && suggestion && <button onClick={() => setProfile({ usual: suggestion, samples: [] })}>Usually {INPUT_LANGUAGES[suggestion].label}</button>}
        <form className="sg-form" onSubmit={(event) => {
          event.preventDefault();
          if (!speakerName.trim() || profiles.profiles.length >= 12) return;
          const next = newSpeaker(crypto.randomUUID(), speakerName.trim());
          setProfiles({ active: next.id, profiles: [...profiles.profiles, next] }); setSpeakerName("");
        }}>
          <label htmlFor="field-speaker">New speaker name</label>
          <input id="field-speaker" maxLength={40} value={speakerName} onChange={(event) => setSpeakerName(event.target.value)} />
          <button disabled={recording || busy || !!draft || !speakerName.trim() || profiles.profiles.length >= 12}>Add speaker</button>
        </form>
      </details>
    </>}
    <PwaControls online={online} updateLocked={recording || busy || !!draft || !!typed} />
  </main>;
}

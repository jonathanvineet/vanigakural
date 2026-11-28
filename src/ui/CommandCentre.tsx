"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { ROLES, type Role, type SttEngine } from "@/contracts";
import { FACTORY_NAME } from "@/data/seed";
import { shortDate } from "@/engine/dates";
import { CONFIG } from "@/config";
import { getApp, useAppStore, useVoiceSession } from "@/voice/useVoiceSession";
import { DEMO_STEPS, runDemoStep } from "@/voice/demo";
import { INPUT_LANGUAGES, REPLY_LANGUAGES, matchingVoice, type InputLanguage, type ReplyLanguage } from "@/voice/languages";
import { phrase } from "@/voice/replies";

const labels: Record<SttEngine, string> = {
  wispr: "Wispr Flow", browser: "Browser speech", typed: "Typed", scripted: "Demo",
};
const roles: Record<Role, string> = { owner: "Owner", staff: "Warehouse", production: "Production" };
const subscribe = () => () => {};
const date = (value: string | null) => value ? shortDate(value) : "Unscheduled";
const preferenceKey = "supplyguard.speech.";

function preference<T extends string>(field: string, choices: Record<T, unknown>, fallback: T): T {
  try {
    const value = window.localStorage.getItem(preferenceKey + field);
    if (value && Object.hasOwn(choices, value)) return value as T;
  } catch { /* Storage can be unavailable or disabled. */ }
  return fallback;
}

function remember(field: string, value: string) {
  try { window.localStorage.setItem(preferenceKey + field, value); } catch { /* Keep the current selection. */ }
}

export function CommandCentre() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [inputLanguage, setInputLanguage] = useState<InputLanguage>(() => preference("input", INPUT_LANGUAGES, "en"));
  const voice = useVoiceSession(undefined, inputLanguage);
  const app = useAppStore();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [demo, setDemo] = useState({ running: false, step: 0 });
  const demoRun = useRef(0);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);

  useEffect(() => {
    getApp().controller.setReplyLanguage(preference("reply", REPLY_LANGUAGES, "en"));
  }, []);

  useEffect(() => () => {
    demoRun.current++;
    getApp().capture.cancel();
    if (speechTimer.current) clearTimeout(speechTimer.current);
    window.speechSynthesis?.cancel();
  }, []);

  if (!mounted) return <main className="sg-shell"><h1>{FACTORY_NAME}</h1><p>Loading production plan…</p></main>;
  const risk = app.selectors.getRiskSummary();
  const materials = app.selectors.getMaterials();
  const options = app.selectors.getRecoveryOptions();
  const events = app.selectors.getEventLog();
  const total = risk.at_risk_order_ids.length;
  const recording = voice.state === "LISTENING";
  const busy = voice.state === "TRANSCRIBING" || voice.state === "EXTRACTING";
  const language = voice.replyLanguage;
  const locale = REPLY_LANGUAGES[language].locale;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy || recording || demo.running) return;
    if (editing) {
      voice.editTranscript(text.trim());
      voice.resubmitEdited();
    } else voice.typeInstead(text.trim());
    setText("");
    setEditing(false);
  }

  function stopDemo() {
    demoRun.current++;
    if (getApp().controller.getSnapshot().pending) voice.reject();
    getApp().controller.reset();
    setDemo({ running: false, step: 0 });
  }

  async function startDemo() {
    if ((events.length || app.decisions.length) && !window.confirm("Start the demo from the beginning? This clears the current demo activity.")) return;
    const run = ++demoRun.current;
    app.resetDemo();
    setEditing(false);
    setText("");
    setDemo({ running: true, step: 0 });
    for (let i = 0; i < DEMO_STEPS.length; i++) {
      await runDemoStep(getApp().controller, i);
      if (run !== demoRun.current) return;
      setDemo({ running: true, step: i + 1 });
      if (i < DEMO_STEPS.length - 1) await new Promise((resolve) => setTimeout(resolve, i === 2 ? 4800 : 3000));
      if (run !== demoRun.current) return;
    }
    setDemo({ running: false, step: DEMO_STEPS.length });
  }

  function speak(reply: string) {
    const speech = window.speechSynthesis;
    const preferred = speech && matchingVoice(speech.getVoices(), language);
    if (!preferred) {
      setSpeechError(phrase(language, "No matching voice is available on this device. Read the reply above.",
        "இந்தச் சாதனத்தில் தமிழ்க் குரல் கிடைக்கவில்லை. மேலே உள்ள பதிலைப் படிக்கவும்.",
        "इस डिवाइस पर हिन्दी आवाज़ उपलब्ध नहीं है। ऊपर दिया जवाब पढ़ें।"));
      return;
    }
    setSpeechError(null);
    speech.cancel();
    if (speechTimer.current) clearTimeout(speechTimer.current);
    const utterance = new SpeechSynthesisUtterance(reply);
    utterance.lang = preferred.lang;
    utterance.voice = preferred;
    utterance.onerror = (event) => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setSpeechError(phrase(language, "Audio could not play. Read the reply above.",
          "குரல் ஒலிக்கவில்லை. மேலே உள்ள பதிலைப் படிக்கவும்.", "ऑडियो नहीं चला। ऊपर दिया जवाब पढ़ें।"));
      }
    };
    speech.speak(utterance);
    speechTimer.current = setTimeout(() => speech.cancel(), CONFIG.ttsMaxSeconds * 1000);
  }

  function exportLog() {
    const url = URL.createObjectURL(new Blob([app.exportJson()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "supplyguard-demo.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="sg-shell">
      <header className="sg-top">
        <div><strong className="sg-brand">SupplyGuard</strong><span>Production desk</span></div>
        <label>Working as <select value={voice.role} disabled={demo.running || busy || recording}
          onChange={(event) => voice.setRole(event.target.value as Role)}>
          {ROLES.map((role) => <option key={role} value={role}>{roles[role]}</option>)}
        </select></label>
      </header>
      <div className="sg-heading">
        <div><h1>{FACTORY_NAME}</h1><p>Illustrative demo data · {date(risk.as_of)} {risk.as_of.slice(0, 4)} · IST</p></div>
        <button disabled={busy || recording} onClick={demo.running ? stopDemo : () => void startDemo()}>
          {demo.running ? "Stop demo" : "Run offline demo"}
        </button>
      </div>
      {demo.step > 0 && <p className="sg-demo" role="status">
        {demo.running ? `Demo ${demo.step} of ${DEMO_STEPS.length} · ${DEMO_STEPS[demo.step - 1].label}` : "Offline demo complete"}
      </p>}
      <div className="sg-grid">
        <section className={`sg-outlook ${total ? "sg-outlook-risk" : ""}`} aria-labelledby="outlook">
          <h2 id="outlook">What breaks next?</h2>
          <p className="sg-outlook-title">{total ? `${total} ${total === 1 ? "order needs" : "orders need"} attention` : "Production is on track"}</p>
          <p>{risk.first_impact_date
            ? `Material runs short on ${date(risk.first_impact_date)}. ${risk.warning_lead_days === 0 ? "Production impact starts today." : `${risk.warning_lead_days} days before production impact.`}`
            : total ? "Check the projected finish dates below." : "All orders are projected to finish on time."}</p>
          {risk.materials.filter((m) => m.shortfall > 0).map((m) => {
            const material = materials.find(({ id }) => id === m.material_id);
            return <p key={m.material_id} className="sg-shortfall"><strong>{m.shortfall} {material?.unit} short</strong> · {material?.name}</p>;
          })}
        </section>
        <section className="sg-entry" aria-labelledby="entry">
          <h2 id="entry">Log a factory update</h2>
          <div className="sg-languages">
            <label>I speak
              <select value={inputLanguage} disabled={demo.running || busy || recording} onChange={(event) => {
                const value = event.target.value as InputLanguage;
                setInputLanguage(value);
                remember("input", value);
              }}>
                {Object.entries(INPUT_LANGUAGES).map(([id, mode]) => <option key={id} value={id} lang={mode.locale}>{mode.label}</option>)}
              </select>
            </label>
            <label>Reply in
              <select value={language} disabled={demo.running || busy || recording} onChange={(event) => {
                const value = event.target.value as ReplyLanguage;
                window.speechSynthesis?.cancel();
                setSpeechError(null);
                voice.setReplyLanguage(value);
                remember("reply", value);
              }}>
                {Object.entries(REPLY_LANGUAGES).map(([id, mode]) => <option key={id} value={id} lang={mode.locale}>{mode.label}</option>)}
              </select>
            </label>
          </div>
          <div className="sg-actions">
            <button className="sg-primary" disabled={demo.running || busy} onClick={recording ? voice.stopTalking : voice.startTalking}>
              {recording ? "Stop recording" : "Record update"}
            </button>
            {(busy || recording) && voice.state !== "EXTRACTING" &&
              <button onClick={voice.cancelTalking}>Cancel</button>}
          </div>
          {recording && <div><label>Microphone level <meter min={0} max={1} value={Math.min(1, voice.level * 4)} /></label>
            {voice.tooQuiet && <p role="status">Too quiet. Move closer to the microphone.</p>}</div>}
          {busy && <p role="status">{voice.state === "EXTRACTING" ? "Checking update…" : "Transcribing…"}</p>}
          <form className="sg-form" onSubmit={submit}>
            <label htmlFor="sg-update">{editing ? "Edit transcript" : "Or type your update"}</label>
            <div><input id="sg-update" value={text} maxLength={1000} onChange={(event) => setText(event.target.value)}
              disabled={demo.running || recording || busy} placeholder="Aluminium sheets will arrive three days late" />
            <button disabled={!text.trim() || demo.running || recording || busy}>{editing ? "Check edit" : "Send"}</button></div>
          </form>
          <div className="sg-response" aria-live="polite">
            {voice.notice && <p>{voice.notice}</p>}
            {voice.error && <p className="sg-warning">{voice.error.message}</p>}
            {voice.transcript && <p className="sg-transcript"><strong>{labels[voice.transcript.engine]}</strong> · {voice.transcript.raw_text}
              {voice.transcript.edited_text != null && <><br />Edited · {voice.transcript.edited_text}</>}</p>}
            {voice.reply && voice.reply !== voice.error?.message && <p className="sg-reply" lang={locale}>{voice.reply}</p>}
            {speechError && <p className="sg-warning" lang={locale}>{speechError}</p>}
          </div>
          <div className="sg-actions">
            {voice.state === "CONFIRMING" && <><button lang={locale} className="sg-primary" disabled={demo.running} onClick={voice.confirm}>{phrase(language, "Yes, save", "ஆம், சேமி", "हाँ, सहेजें")}</button>
              <button lang={locale} disabled={demo.running} onClick={voice.reject}>{phrase(language, "Discard", "வேண்டாம்", "रद्द करें")}</button></>}
            {voice.awaiting === "offer_recovery" && <button disabled={demo.running || busy || recording} onClick={app.readOptions}>Review recovery options</button>}
            {voice.transcript && <button disabled={demo.running || busy || recording} onClick={() => {
              setText(voice.transcript?.edited_text ?? voice.transcript?.raw_text ?? "");
              setEditing(true);
              document.getElementById("sg-update")?.focus();
            }}>Edit transcript</button>}
            {voice.error?.retryable && <button disabled={demo.running || busy || recording} onClick={voice.retry}>Retry</button>}
            {voice.error?.code === "stt_failed" && <button disabled={demo.running || busy || recording} onClick={voice.startBrowserSpeech}>Try browser speech</button>}
            {voice.reply && !voice.error && <button lang={locale} disabled={recording || busy} onClick={() => speak(voice.reply!)}>{phrase(language, "Listen", "கேட்க", "सुनें")}</button>}
          </div>
        </section>
      </div>
      <div className="sg-ledgers">
        <section aria-labelledby="orders"><h2 id="orders">Customer orders</h2>
          {risk.orders.map((order) => <article className="sg-row" key={order.order_id}>
            <div><h3>{order.order_id}</h3><p>{order.reason}</p></div>
            <div className="sg-order-meta"><strong className={order.status === "at_risk" ? "sg-warning" : "sg-good"}>
              {order.status === "at_risk" ? "At risk" : "On track"}</strong>
              <span>Due {date(order.due_date)}</span><span>Finish {date(order.projected_finish)}</span></div>
          </article>)}
        </section>
        <section aria-labelledby="stock"><h2 id="stock">Material position</h2>
          {risk.materials.map((m) => <article className="sg-row" key={m.material_id}>
            <div><h3>{materials.find(({ id }) => id === m.material_id)?.name}</h3>
              <p>{m.on_hand} on hand · {m.required_open_orders} needed</p>
              <p>{m.incoming_in_time} incoming in time · {m.incoming_late} late</p></div>
            {m.shortfall > 0 && <strong className="sg-warning">{m.shortfall} short</strong>}
          </article>)}
        </section>
      </div>
      {options.length > 0 && <section className="sg-section" aria-labelledby="recovery"><h2 id="recovery">Recovery options</h2>
        {options.map((option) => <article className="sg-row sg-recovery" key={option.id}>
          <div><h3>{option.id}. {option.title}</h3>
          <p>{option.result.orders.map((order) => `${order.order_id} · ${date(order.projected_finish)} (${order.status === "at_risk" ? "at risk" : "on time"})`).join(" | ")}</p>
          <ul>{option.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></div>
          <div className="sg-actions">
            <button className="sg-primary" disabled={voice.role !== "owner" || demo.running || busy || recording} onClick={() => app.approveOption(option.id)}>Approve {option.id}</button>
            <button disabled={voice.role !== "owner" || demo.running || busy || recording} onClick={() => app.rejectOption(option.id)}>Reject {option.id}</button>
          </div>
        </article>)}
      </section>}
      <details className="sg-section sg-activity">
        <summary>Activity ({events.length + app.decisions.length})</summary>
        <div className="sg-actions">
          <button onClick={exportLog}>Export demo data</button>
          <button disabled={demo.running || recording} onClick={() => {
            if (window.confirm("Reset the factory and clear demo activity?")) {
              app.resetDemo();
              setEditing(false);
              setText("");
              setDemo({ running: false, step: 0 });
            }
          }}>Reset demo data</button>
        </div>
        {app.decisions.slice().reverse().map((decision) => <p className="sg-log" key={decision.id}>{decision.note}</p>)}
        {events.slice().reverse().map((event) => <article className="sg-log" key={event.id}>
          <p>{event.raw_transcript}</p>
          {event.edited_transcript != null && <p>Edited · {event.edited_transcript}</p>}
          <small>{labels[event.stt_engine]} · {event.extractor} · {event.confirmation_outcome.replaceAll("_", " ")}</small>
        </article>)}
      </details>
    </main>
  );
}

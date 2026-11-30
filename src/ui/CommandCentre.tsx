"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { ROLES, type Role, type SttEngine } from "@/contracts";
import { PRECAST_FACTORY } from "@/data/precast/seed";
import type { Blueprint } from "@/data/onboarding/workspace";
import { newId } from "@/data/store";
import { shortDate } from "@/engine/dates";
import { CONFIG } from "@/config";
import { getApp, useAppStore, useVoiceSession } from "@/voice/useVoiceSession";
import { MANUFACTURING_DEMO_STEPS, PRECAST_DEMO_STEPS, runDemoStep } from "@/voice/demo";
import { OnboardWorkspace } from "./OnboardWorkspace";
import { INPUT_LANGUAGES, REPLY_LANGUAGES, matchingVoice, type InputMode, type ReplyLanguage } from "@/voice/languages";
import { detectSpeechMode, learnFrom, loadSpeakerProfiles, newSpeaker, PROFILE_STORAGE_KEY, suggestedInput, type SpeakerProfile } from "@/voice/profiles";
import { phrase } from "@/voice/replies";
import { speechChunks } from "@/voice/speech";
import { useConnection } from "@/pwa/connection";
import { PwaControls } from "@/pwa/PwaControls";
import { PlanBoard } from "@/ui/PlanBoard";
import { DESK_COPY, DESK_LANGUAGES } from "@/ui/deskCopy";
import { Dock } from "@/ui/Dock";
import { applyTheme, isTheme, THEMES, type Theme } from "@/ui/theme";

const labels: Record<SttEngine, string> = {
  wispr: "Wispr Flow", parakeet: "NVIDIA Parakeet", browser: "Browser speech", typed: "Typed", scripted: "Demo",
};
const roles: Record<Role, string> = { owner: "Owner", staff: "Warehouse", production: "Production" };
const subscribe = () => () => {};
const date = (value: string | null) => value ? shortDate(value) : "Unscheduled";
export function CommandCentre() {
  const online = useConnection();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [speakers, setSpeakers] = useState(() => {
    try { return loadSpeakerProfiles(window.localStorage); } catch { return loadSpeakerProfiles(); }
  });
  const [speakerName, setSpeakerName] = useState("");
  const active = speakers.profiles.find((profile) => profile.id === speakers.active)!;
  const voice = useVoiceSession(undefined, { mode: active.input, usual: active.usual }, (heard, detected) => {
    const sample = detectSpeechMode(heard, detected);
    if (sample) updateSpeaker((profile) => learnFrom(profile, sample));
  });
  const heard = voice.transcript;
  const detectedMode = useMemo(() => heard && (heard.engine === "wispr" || heard.engine === "parakeet" || heard.engine === "browser")
    ? detectSpeechMode(heard.raw_text, heard.detected_language) : null, [heard]);
  const app = useAppStore();
  const [onboarding, setOnboarding] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const onboardButton = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [demo, setDemo] = useState({ running: false, step: 0 });
  const demoRun = useRef(0);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  // Which capped part of the current reply "Listen" plays next (reset when the reply changes).
  const [speechPart, setSpeechPart] = useState({ reply: "", next: 0 });
  // Warning lead captured when the demo reaches the at-risk step; shown on the final card.
  const [demoLead, setDemoLead] = useState<number | null>(null);
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    if (isTheme(current)) setTheme(current);
  }, []);
  useEffect(() => { getApp().controller.setReplyLanguage(active.reply); }, [active.reply]);
  useEffect(() => {
    try { window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(speakers)); } catch { /* Use the in-memory profiles. */ }
  }, [speakers]);

  useEffect(() => () => {
    demoRun.current++;
    getApp().capture.cancel();
    if (speechTimer.current) clearTimeout(speechTimer.current);
    window.speechSynthesis?.cancel();
  }, []);

  if (!mounted) return <main className="sg-shell sg-loading"><h1>{PRECAST_FACTORY}</h1><p>Loading production plan…</p></main>;
  const risk = app.selectors.getRiskSummary();
  const materials = app.selectors.getMaterials();
  const orders = app.selectors.getOrders();
  const workspace = app.workspaces.entries.find((item) => item.id === app.workspaces.active)!;
  const precast = materials.some((material) => material.id === "cement");
  const demoSteps = precast ? PRECAST_DEMO_STEPS : MANUFACTURING_DEMO_STEPS;
  const canDemo = precast || app.suppliers.some((supplier) => supplier.id === "mock_primary_steel");
  const options = app.selectors.getRecoveryOptions();
  const events = app.selectors.getEventLog();
  const deliveries = app.purchaseOrders.filter((po) => po.status === "open");
  const shortfalls = risk.materials.filter((material) => material.shortfall > 0);
  const total = risk.at_risk_order_ids.length;
  const recording = voice.state === "LISTENING";
  const busy = voice.state === "TRANSCRIBING" || voice.state === "EXTRACTING";
  const language = voice.replyLanguage;
  const locale = REPLY_LANGUAGES[language].locale;
  const t = DESK_COPY[language];
  const speechBusy = demo.running || busy || recording;
  const speakerLocked = speechBusy || Boolean(voice.pending);
  const suggestion = active.input === "auto" ? suggestedInput(active) : undefined;

  function createWorkspace(name: string, blueprint: Blueprint) {
    if (speakerLocked) throw new Error("Finish or discard the current update first.");
    app.createWorkspace(name, blueprint);
    resetSpeakerConversation();
    setDemo({ running: false, step: 0 });
    setOnboarding(false);
    setWorkspaceMessage(`${name} is ready with mock orders and stock.`);
    requestAnimationFrame(() => onboardButton.current?.focus());
  }

  function switchWorkspace(id: string) {
    if (speakerLocked || id === workspace.id) return;
    app.switchWorkspace(id);
    resetSpeakerConversation();
    setDemo({ running: false, step: 0 });
    setWorkspaceMessage("");
    setOnboarding(false);
  }

  function updateSpeaker(update: (profile: SpeakerProfile) => SpeakerProfile) {
    setSpeakers((current) => ({
      ...current,
      profiles: current.profiles.map((profile) => profile.id === active.id ? update(profile) : profile),
    }));
  }

  function resetSpeakerConversation() {
    const { capture, controller } = getApp();
    capture.cancel();
    controller.reset();
    window.speechSynthesis?.cancel();
    setSpeechError(null);
    setEditing(false);
    setText("");
  }

  function addSpeaker(event: FormEvent) {
    event.preventDefault();
    const name = speakerName.trim();
    if (!name || speakerLocked) return;
    const profile = newSpeaker(newId("speaker"), name);
    resetSpeakerConversation();
    setSpeakers((current) => ({ active: profile.id, profiles: [...current.profiles, profile] }));
    setSpeakerName("");
  }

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
    setDemoLead(null);
    for (let i = 0; i < demoSteps.length; i++) {
      await runDemoStep(getApp().controller, i, demoSteps);
      if (run !== demoRun.current) return;
      const lead = getApp().store.risk().warning_lead_days;
      if (lead != null) setDemoLead(lead);
      const reply = getApp().controller.getSnapshot().reply;
      if (reply) speak(reply, true);
      setDemo({ running: true, step: i + 1 });
      if (i < demoSteps.length - 1) await new Promise((resolve) => setTimeout(resolve, i === (precast ? 2 : 0) ? 4800 : 3000));
      if (run !== demoRun.current) return;
    }
    setDemo({ running: false, step: demoSteps.length });
  }

  /** Speak the next ≤35-word part of `reply`. `quiet` skips the missing-voice warning (used by the demo). */
  function speak(reply: string, quiet = false) {
    const speech = window.speechSynthesis;
    const preferred = speech && matchingVoice(speech.getVoices(), language);
    const parts = speechChunks(reply);
    const index = quiet || speechPart.reply !== reply ? 0 : speechPart.next % parts.length;
    setSpeechPart({ reply, next: index + 1 });
    if (!preferred) {
      if (quiet) return;
      setSpeechError(phrase(language, "No matching voice is available on this device. Read the reply above.",
        "இந்தச் சாதனத்தில் தமிழ்க் குரல் கிடைக்கவில்லை. மேலே உள்ள பதிலைப் படிக்கவும்.",
        "इस डिवाइस पर हिन्दी आवाज़ उपलब्ध नहीं है। ऊपर दिया जवाब पढ़ें।"));
      return;
    }
    setSpeechError(null);
    speech.cancel();
    if (speechTimer.current) clearTimeout(speechTimer.current);
    const utterance = new SpeechSynthesisUtterance(parts[index] ?? reply);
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
    link.download = "vanigakural-demo.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="sg-shell" id="production-desk">
      <Dock label={t.nav.menu} items={[
        { id: "home", label: "Vanigakural", href: "/", external: true, icon: <svg viewBox="0 0 24 24"><path d="M12 2.5 20 5.8v6c0 4.7-3.3 8-8 10.4-4.7-2.4-8-5.7-8-10.4v-6z" /><path d="M7 12h3l1.5-3.3 1.8 5.8 1.4-2.5H17" /></svg> },
        { id: "log", label: t.nav.log, href: "#entry", separatorBefore: true, icon: <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 10.5a7 7 0 0 0 14 0M12 17.5V21" /></svg> },
        { id: "orders", label: t.nav.orders, href: "#orders", icon: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="M8 9h8M8 12.5h8M8 16h5" /></svg> },
        { id: "materials", label: t.nav.materials, href: "#stock", phoneHidden: true, icon: <svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></svg> },
        { id: "activity", label: t.nav.activity, href: "#activity", icon: <svg viewBox="0 0 24 24"><path d="M3 12h4l2.5-6 4 12 2.5-6H21" /></svg> },
        { id: "controller", label: t.nav.controller, href: "/controller", external: true, phoneHidden: true, icon: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg> },
        { id: "language", label: t.language, separatorBefore: true,
          icon: <span className="sg-dock-text" lang={DESK_LANGUAGES.find((l) => l.id === language)?.lang}>{language === "en" ? "EN" : language === "ta" ? "த" : "हि"}</span>,
          menu: { options: DESK_LANGUAGES.map((l) => ({ id: l.id, label: l.label, lang: l.lang })), selected: language, disabled: speechBusy,
            onSelect: (id) => {
              if (id === active.reply || !(id === "en" || id === "ta" || id === "hi")) return;
              window.speechSynthesis?.cancel();
              setSpeechError(null);
              updateSpeaker((profile) => ({ ...profile, reply: id }));
            } } },
        { id: "role", label: `${t.workingAs}: ${roles[voice.role]}`, icon: <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></svg>,
          menu: { options: ROLES.map((role) => ({ id: role, label: roles[role] })), selected: voice.role, disabled: demo.running || busy || recording,
            onSelect: (id) => voice.setRole(id as Role) } },
        { id: "theme", label: t.theme, icon: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" /></svg>,
          menu: { options: THEMES.map((theme) => ({ id: theme.id, label: t.themes[theme.id] })), selected: theme,
            onSelect: (id) => { if (isTheme(id)) { setTheme(id); applyTheme(id); } } } },
      ]} />
      <div className="sg-heading">
        <div><h1>{workspace.name}</h1><p>{workspace.id === "demo" ? t.demoYard : t.mockWorkspace} · {date(risk.as_of)} {risk.as_of.slice(0, 4)} · IST</p></div>
        <div className="sg-actions">
          <button ref={onboardButton} disabled={speakerLocked} aria-expanded={onboarding}
            aria-controls={onboarding ? "sg-onboard" : undefined} onClick={() => { setWorkspaceMessage(""); setOnboarding(!onboarding); }}>{t.onboard}</button>
          {canDemo && <button disabled={busy || recording || onboarding || (!demo.running && Boolean(voice.pending))} onClick={demo.running ? stopDemo : () => void startDemo()}>
            {demo.running ? t.stopDemo : t.runDemo}
          </button>}
        </div>
      </div>
      <PwaControls online={online} updateLocked={speakerLocked || onboarding || Boolean(text.trim())} />
      {app.workspaces.entries.length > 1 && <label className="sg-workspace-picker">Workspace <select value={workspace.id}
        disabled={speakerLocked} onChange={(event) => switchWorkspace(event.target.value)}>
        {app.workspaces.entries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      {workspaceMessage && <p className="sg-demo" role="status">{workspaceMessage}</p>}
      {onboarding && <OnboardWorkspace locked={speakerLocked} onCreate={createWorkspace} onClose={() => {
        setOnboarding(false);
        onboardButton.current?.focus();
      }} />}
      {demo.step > 0 && <p className="sg-demo" role="status">
        {demo.running ? `Demo ${demo.step} of ${demoSteps.length} · ${demoSteps[demo.step - 1].label}` : "Offline demo complete"}
      </p>}
      {!demo.running && demo.step === demoSteps.length && demoLead != null && <p className="sg-demo sg-demo-result" role="status">
        Warned {demoLead} {demoLead === 1 ? "day" : "days"} before production impact · computed by the engine · illustrative data
      </p>}
      <div className="sg-grid">
        <section className="sg-outlook" aria-labelledby="outlook">
          <div className="sg-outlook-copy">
            <h2 id="outlook">{total ? t.attention(total) : t.onTrackTitle}</h2>
            <p className="sg-impact">{risk.first_impact_date
              ? `${t.runsShort(date(risk.first_impact_date))} ${risk.warning_lead_days === 0 ? t.impactToday : t.impactIn(risk.warning_lead_days ?? 0)}`
              : total ? t.checkBelow : t.allOnTime}</p>
            {shortfalls.length > 0 && <ul className="sg-shortfalls">
              {shortfalls.map((position) => {
                const material = materials.find(({ id }) => id === position.material_id);
                return <li key={position.material_id}>
                  <strong>{position.shortfall.toLocaleString("en-IN")} {material?.unit} {t.short}</strong><span>{material?.name}</span>
                </li>;
              })}
            </ul>}
            {options.length > 0 && <a className="sg-text-link" href="#recovery">{t.seeRecovery}</a>}
          </div>
          <PlanBoard risk={risk} orders={orders} deliveries={deliveries} materials={materials} suppliers={app.suppliers} labels={t.plan} />
        </section>
        <section className="sg-entry" aria-labelledby="entry">
          <h2 id="entry" tabIndex={-1}>{t.logTitle}</h2>
          <div className="sg-speaker">
            <label>{t.speaker} <select value={active.id} disabled={speakerLocked} onChange={(event) => {
              const id = event.target.value;
              if (id === active.id || speakerLocked) return;
              resetSpeakerConversation();
              setSpeakers((current) => ({ ...current, active: id }));
              setSpeakerName("");
            }}>{speakers.profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>
            <span>{active.input === "auto" ? `Auto${active.usual ? ` · Usually ${INPUT_LANGUAGES[active.usual].label}` : ""}` : INPUT_LANGUAGES[active.input].label}</span>
          </div>
          <div className="sg-actions sg-capture">
            <button className={`sg-primary sg-record${recording ? " sg-recording" : ""}`} disabled={demo.running || busy || (!online && !recording)} onClick={recording ? voice.stopTalking : voice.startTalking}>
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
                {recording ? <rect x="7" y="7" width="10" height="10" rx="1" /> :
                  <><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>}
              </svg>
              {recording ? t.stopRecording : t.record}
            </button>
            {(busy || recording) && voice.state !== "EXTRACTING" &&
              <button onClick={voice.cancelTalking}>{t.cancel}</button>}
            <small className="sg-engine-note">{active.input === "en" ? "NVIDIA Parakeet · Wispr Flow" : t.voiceBy}</small>
          </div>
          {recording && <div><label>Microphone level <meter min={0} max={1} value={Math.min(1, voice.level * 4)} /></label>
            {voice.tooQuiet && <p role="status">Too quiet. Move closer to the microphone.</p>}</div>}
          {busy && <p role="status">{voice.state === "EXTRACTING" ? "Checking update…" : "Transcribing…"}</p>}
          <form className="sg-form" onSubmit={submit}>
            <label htmlFor="sg-update">{editing ? t.editTranscript : t.typeUpdate}</label>
            <div><input id="sg-update" value={text} maxLength={1000} onChange={(event) => setText(event.target.value)}
              disabled={demo.running || recording || busy} placeholder={precast ? "Cement is three days late" : "40 kg steel coil received"} />
            <button disabled={!text.trim() || demo.running || recording || busy}>{editing ? t.checkEdit : t.send}</button></div>
          </form>
          <details className="sg-speech-settings">
            <summary>{t.speechSettings}</summary>
            <div className="sg-languages">
              <label>{t.iSpeak}
                <select value={active.input} disabled={speechBusy} onChange={(event) => {
                  const input = event.target.value as InputMode;
                  updateSpeaker((profile) => ({ ...profile, input }));
                }}>
                  <option value="auto">Auto detect</option>
                  {Object.entries(INPUT_LANGUAGES).map(([id, mode]) => <option key={id} value={id} lang={mode.locale}>{mode.label}</option>)}
                </select>
              </label>
              <label>{t.replyIn}
                <select value={active.reply} disabled={speechBusy} onChange={(event) => {
                  const reply = event.target.value as ReplyLanguage;
                  window.speechSynthesis?.cancel();
                  setSpeechError(null);
                  updateSpeaker((profile) => ({ ...profile, reply }));
                }}>
                  {Object.entries(REPLY_LANGUAGES).map(([id, mode]) => <option key={id} value={id} lang={mode.locale}>{mode.label}</option>)}
                </select>
              </label>
            </div>
            <form className="sg-form sg-add-speaker" onSubmit={addSpeaker}>
              <label htmlFor="sg-speaker-name">{t.newSpeaker}</label>
              <div><input id="sg-speaker-name" maxLength={40} value={speakerName} disabled={speakerLocked}
                onChange={(event) => setSpeakerName(event.target.value)} />
              <button disabled={speakerLocked || !speakerName.trim()}>{t.addSpeaker}</button></div>
            </form>
          </details>
          {suggestion && <div className="sg-speech-suggestion" role="status">
            <p>Recent recordings suggest {INPUT_LANGUAGES[suggestion].label} as your usual speech.</p>
            <div className="sg-actions">
              <button disabled={speechBusy} onClick={() => updateSpeaker((profile) => ({ ...profile, usual: suggestion, samples: [] }))}>Use suggestion</button>
              <button disabled={speechBusy} onClick={() => updateSpeaker((profile) => ({ ...profile, samples: [] }))}>Keep current</button>
            </div>
          </div>}
          <div className={`sg-response${voice.notice || voice.error || voice.transcript || voice.reply || speechError ? " sg-response-visible" : ""}`} aria-live="polite">
            {voice.notice && <p>{voice.notice}</p>}
            {voice.error && <p className="sg-warning">{voice.error.message}</p>}
            {voice.transcript && <p className="sg-transcript"><strong>{labels[voice.transcript.engine]}
              {(voice.transcript.engine === "wispr" || voice.transcript.engine === "parakeet") && [
                voice.transcript.latency_ms != null ? ` ${(voice.transcript.latency_ms / 1000).toFixed(1)} s` : "",
                voice.transcript.detected_language ? ` · ${voice.transcript.detected_language}` : "",
              ].join("")}</strong> · {voice.transcript.raw_text}
              {detectedMode && <><br />Detected · {INPUT_LANGUAGES[detectedMode].label}</>}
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
            {online && voice.error?.code === "stt_failed" && <button disabled={demo.running || busy || recording} onClick={voice.startBrowserSpeech}>Try browser speech</button>}
            {voice.reply && !voice.error && (() => {
              const parts = speechChunks(voice.reply).length;
              const next = speechPart.reply === voice.reply ? speechPart.next : 0;
              const label = phrase(language, "Listen", "கேட்க", "सुनें");
              return <button lang={locale} disabled={recording || busy} onClick={() => speak(voice.reply!)}>
                {parts > 1 && next > 0 && next < parts ? `${label} (${next + 1}/${parts})` : label}</button>;
            })()}
          </div>
        </section>
      </div>
      {options.length > 0 && <section className="sg-section sg-recovery-section" aria-labelledby="recovery">
        <h2 id="recovery">{t.recovery} <small className="sg-illustrative">{t.illustrative}</small></h2>
        {options.map((option) => <article className="sg-row sg-recovery" key={option.id}>
          <div><h3>{option.id}. {option.title}</h3>
          <p>{option.result.orders.map((order) => `${order.order_id} · ${date(order.projected_finish)} (${order.status === "at_risk" ? "at risk" : "on time"})`).join(" | ")}</p>
          <ul>{option.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></div>
          <div className="sg-actions">
            <button className="sg-primary" disabled={voice.role !== "owner" || demo.running || busy || recording} onClick={() => app.approveOption(option.id)}>{t.approve} {option.id}</button>
            <button disabled={voice.role !== "owner" || demo.running || busy || recording} onClick={() => app.rejectOption(option.id)}>{t.reject} {option.id}</button>
          </div>
        </article>)}
      </section>}
      <div className="sg-ledgers">
        <section aria-labelledby="orders"><h2 id="orders">{t.orders} <small className="sg-illustrative">{t.illustrative}</small></h2>
          {risk.orders.map((order) => {
            const lot = orders.find((item) => item.id === order.order_id);
            return <article className="sg-row" key={order.order_id}>
            <div><h3>{order.order_id} · {lot?.product}</h3>
              {lot && <p>{[`${lot.quantity} units`, lot.production_batch, lot.bay].filter(Boolean).join(" · ")}</p>}
              {lot?.project && <p>{lot.project}</p>}<p>{order.reason}</p></div>
            <div className="sg-order-meta"><strong className={order.status === "at_risk" ? "sg-warning" : undefined}>
              {order.status === "at_risk" ? t.atRisk : t.onTrack}</strong>
              <span>{t.due} {date(order.due_date)}</span><span>{t.finish} {date(order.projected_finish)}</span></div>
          </article>; })}
        </section>
        <section aria-labelledby="stock"><h2 id="stock">{t.materials} <small className="sg-illustrative">{t.illustrative}</small></h2>
          {risk.materials.map((m) => {
            const material = materials.find(({ id }) => id === m.material_id);
            return <article className="sg-row" key={m.material_id}>
              <div><h3>{material?.name}</h3>
                <p>{m.on_hand.toLocaleString("en-IN")} {material?.unit} on hand · {m.required_open_orders.toLocaleString("en-IN")} needed</p>
                <p>{m.incoming_in_time.toLocaleString("en-IN")} incoming in time · {m.incoming_late.toLocaleString("en-IN")} late</p></div>
              {m.shortfall > 0 && <strong className="sg-warning">{m.shortfall.toLocaleString("en-IN")} {material?.unit} short</strong>}
            </article>;
          })}
        </section>
      </div>
      <details className="sg-section sg-activity">
        <summary>{t.deliveries} <span className="sg-count">{deliveries.length}</span></summary>
        {!deliveries.length && <p className="sg-empty">No open supplier deliveries.</p>}
        {deliveries.map((po) => {
          const material = materials.find((item) => item.id === po.material_id);
          const supplier = app.suppliers.find((entry) => entry.id === po.supplier_id)?.name;
          return <article className="sg-row" key={po.id}>
            <div><h3>{po.id} · {supplier}</h3><p>{po.quantity.toLocaleString("en-IN")} {material?.unit} · {material?.name}</p></div>
            <div className="sg-order-meta"><span>Promised {date(po.due_date)}</span><strong>Expected {date(po.expected_date)}</strong></div>
          </article>;
        })}
      </details>
      <details className="sg-section sg-activity" id="activity">
        <summary>{t.activity} <span className="sg-count">{events.length + app.decisions.length}</span></summary>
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
        {!events.length && !app.decisions.length && <p className="sg-empty">No updates or decisions recorded yet.</p>}
        {app.decisions.slice().reverse().map((decision) => <p className="sg-log" key={decision.id}>{decision.note}</p>)}
        {events.slice().reverse().map((event) => <article className="sg-log" key={event.id}>
          <p>{event.raw_transcript}</p>
          {event.edited_transcript != null && <p>Edited · {event.edited_transcript}</p>}
          <small>{labels[event.stt_engine]} · {event.extractor} · {event.confirmation_outcome.replaceAll("_", " ")}</small>
        </article>)}
      </details>
      <footer className="sg-footer">
        <p>{t.footer}</p>
        <a href="#production-desk">{t.backToTop}</a>
      </footer>
    </main>
  );
}

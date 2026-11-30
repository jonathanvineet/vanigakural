"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReplyLanguage } from "@/voice/languages";
import { COPY, LANGUAGE_NAMES, readingScript, SPEECH_MODES } from "./copy";
import { useReadAloud } from "./useReadAloud";

const PAGE_LANGUAGES: { id: ReplyLanguage; label: string; lang: string }[] = [
  { id: "en", label: "EN", lang: "en-IN" },
  { id: "ta", label: "தமிழ்", lang: "ta" },
  { id: "hi", label: "हिन्दी", lang: "hi" },
];
const STORAGE_KEY = "supplyguard.landing.language";

export function Landing() {
  const [language, setLanguage] = useState<ReplyLanguage>("en");
  const [mode, setMode] = useState(SPEECH_MODES[0].id);
  const { state, read, stop } = useReadAloud();
  const c = COPY[language];
  const pageLang = PAGE_LANGUAGES.find((l) => l.id === language)!.lang;
  const active = SPEECH_MODES.find((m) => m.id === mode)!;

  useEffect(() => {
    // ?lang=ta or ?lang=hi gives a shareable link per language; otherwise use the last choice.
    const isLanguage = (v: string | null): v is ReplyLanguage => v === "en" || v === "ta" || v === "hi";
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (isLanguage(fromUrl)) return setLanguage(fromUrl);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isLanguage(saved)) setLanguage(saved);
    } catch { /* storage is optional */ }
  }, []);

  function choose(next: ReplyLanguage) {
    stop();
    setLanguage(next);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* storage is optional */ }
  }

  const readingPage = state.status === "reading" && state.id === "page";
  const status = state.status === "reading"
    ? c.read.progress.replace("{n}", String(state.part)).replace("{m}", String(state.total))
    : state.status === "missing" ? c.read.missing.replace("{lang}", LANGUAGE_NAMES[language][state.language])
      : state.status === "unsupported" ? c.read.unsupported : "";
  const toggleRead = () => readingPage ? stop() : read("page", readingScript(c), language);

  return (
    <div className="lp" lang={pageLang}>
      <p className="lp-banner">{c.banner}</p>

      <header className="lp-nav">
        <Link href="/" className="lp-brand" aria-label="SupplyGuard home"><span className="lp-mark" aria-hidden>●</span> SupplyGuard</Link>
        <nav aria-label="Sections" className="lp-links">
          <a href="#how">{c.nav.how}</a><a href="#why">{c.nav.why}</a><a href="#languages">{c.nav.langs}</a>
        </nav>
        <div className="lp-nav-end">
          <div className="lp-lang" role="group" aria-label="Page language">
            {PAGE_LANGUAGES.map((l) => (
              <button key={l.id} lang={l.lang} aria-pressed={language === l.id} onClick={() => choose(l.id)}>{l.label}</button>
            ))}
          </div>
          <Link href="/desk" className="lp-pill lp-pill-ink">{c.nav.open}</Link>
        </div>
      </header>

      <section className="lp-hero" aria-labelledby="lp-title">
        <div className="lp-hero-inner">
          <h1 id="lp-title">{c.hero.title}</h1>
          <hr />
          <p className="lp-hero-sub">{c.hero.sub}</p>
          <div className="lp-actions">
            <Link href="/desk" className="lp-pill lp-pill-cream">{c.hero.open}</Link>
            <button className="lp-pill lp-pill-ghost" onClick={toggleRead} aria-pressed={readingPage}>
              <span aria-hidden>{readingPage ? "■" : "▶"}</span> {readingPage ? c.read.stop : c.hero.read}
            </button>
          </div>
          <p className="lp-read-status" role="status" aria-live="polite">{status}</p>
        </div>
        <div className="lp-strip">
          <span className="lp-strip-label">{c.hero.strip}</span>
          {["English", "தமிழ்", "हिन्दी", "Tanglish", "Hinglish"].map((l) => <span key={l}>{l}</span>)}
          <span className="lp-strip-sep" aria-hidden>·</span>
          <span className="lp-strip-brand">Wispr Flow</span><span className="lp-strip-brand">Scaler</span>
        </div>
      </section>

      <main>
        <section id="how" className="lp-section">
          <p className="lp-kicker">{c.what.kicker}</p>
          <h2>{c.what.title}</h2>
          <p className="lp-lead">{c.what.body}</p>
          <ol className="lp-steps">
            {c.what.steps.map((s, i) => (
              <li key={s.title}><span className="lp-step-no">0{i + 1}</span><h3>{s.title}</h3><p>{s.body}</p></li>
            ))}
          </ol>
        </section>

        <section className="lp-stats" aria-labelledby="lp-stats-title">
          <div className="lp-stats-head"><h2 id="lp-stats-title">{c.stats.title}</h2><p>{c.stats.note}</p></div>
          <dl>
            <div><dt>{c.stats.short}</dt><dd>5,040</dd></div>
            <div><dt>{c.stats.orders}</dt><dd>2</dd></div>
            <div><dt>{c.stats.days}</dt><dd>4</dd></div>
          </dl>
        </section>

        <section id="why" className="lp-section">
          <p className="lp-kicker">{c.why.kicker}</p>
          <h2>{c.why.title}</h2>
          <p className="lp-lead">{c.why.intro}</p>
          <div className="lp-cards">
            {c.why.cards.map((card) => <article key={card.title}><h3>{card.title}</h3><p>{card.body}</p></article>)}
          </div>
          <p className="lp-note">{c.why.honesty}</p>
        </section>

        <section id="languages" className="lp-section lp-languages">
          <p className="lp-kicker">{c.langs.kicker}</p>
          <h2>{c.langs.title}</h2>
          <p className="lp-lead">{c.langs.intro}</p>
          <div className="lp-tabs" role="tablist" aria-label={c.nav.langs}>
            {SPEECH_MODES.map((m) => (
              <button key={m.id} role="tab" id={`lp-tab-${m.id}`} aria-selected={mode === m.id} aria-controls="lp-phrases"
                lang={m.lang} onClick={() => setMode(m.id)}>{m.label}</button>
            ))}
          </div>
          <ul id="lp-phrases" className="lp-phrases" role="tabpanel" aria-labelledby={`lp-tab-${active.id}`}>
            {active.phrases.map((p) => {
              const id = `${active.id}:${p.text}`;
              const playing = state.status === "reading" && state.id === id;
              return (
                <li key={p.text}>
                  <div className="lp-phrase-meta">
                    <span className="lp-role">{c.langs.roles[p.role]}</span>
                    {p.after && <span className="lp-after">{c.langs.after}: <q lang={active.lang}>{p.after}</q></span>}
                  </div>
                  <p className="lp-say" lang={active.lang}>“{p.text}”</p>
                  <p className="lp-result">→ {c.langs.outcomes[p.outcome]}</p>
                  <button className="lp-listen" aria-pressed={playing}
                    onClick={() => playing ? stop() : read(id, [p.text], active.voice)}>
                    <span aria-hidden>{playing ? "■" : "▶"}</span> {playing ? c.read.stop : c.read.listen}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="lp-section lp-voice">
          <div>
            <p className="lp-kicker">{c.voice.kicker}</p>
            <h2>{c.voice.title}</h2>
            <p className="lp-lead">{c.voice.body}</p>
          </div>
          <button className="lp-pill lp-pill-blue" onClick={toggleRead} aria-pressed={readingPage}>
            <span aria-hidden>{readingPage ? "■" : "▶"}</span> {readingPage ? c.read.stop : c.read.start}
          </button>
        </section>

        <section className="lp-try">
          <h2>{c.try.title}</h2>
          <ol>{c.try.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <Link href="/desk" className="lp-pill lp-pill-cream">{c.try.open}</Link>
        </section>
      </main>

      <footer className="lp-footer">{c.footer}</footer>
    </div>
  );
}

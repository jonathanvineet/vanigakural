"use client";
// Landing page. Minimal by design: ink on cream (Wispr Flow) with one Scaler-blue accent,
// one effect (the particle waveform in the hero), real product output only. See docs/DECISIONS.md.

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReplyLanguage } from "@/voice/languages";
import { COPY, LANGUAGE_NAMES, readingScript, REAL_REPLIES, SPEECH_MODES } from "./copy";
import { ParticleWave } from "./ParticleWave";
import { useReadAloud } from "./useReadAloud";
import { ThemeSwitch } from "@/ui/ThemeSwitch";

const PAGE_LANGUAGES: { id: ReplyLanguage; label: string; lang: string }[] = [
  { id: "en", label: "EN", lang: "en-IN" },
  { id: "ta", label: "தமிழ்", lang: "ta" },
  { id: "hi", label: "हिन्दी", lang: "hi" },
];
const STORAGE_KEY = "supplyguard.landing.language";
const isLanguage = (v: string | null): v is ReplyLanguage => v === "en" || v === "ta" || v === "hi";

export function Landing() {
  const [language, setLanguage] = useState<ReplyLanguage>("en");
  const [mode, setMode] = useState(SPEECH_MODES[0].id);
  const { state, read, stop } = useReadAloud();
  const c = COPY[language];
  const pageLang = PAGE_LANGUAGES.find((l) => l.id === language)!.lang;
  const active = SPEECH_MODES.find((m) => m.id === mode)!;

  useEffect(() => {
    // ?lang=ta or ?lang=hi gives a shareable link per language; otherwise the last choice.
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
  const status = readingPage
    ? c.listen.progress.replace("{n}", String(state.part)).replace("{m}", String(state.total))
    : state.status === "missing" ? c.listen.missing.replace("{lang}", LANGUAGE_NAMES[language][state.language])
      : state.status === "unsupported" ? c.listen.unsupported : "";

  return (
    <div className="lp" lang={pageLang}>
      <p className="lp-banner">{c.banner}</p>

      <header className="lp-nav lp-wrap">
        <Link href="/" className="lp-brand">SupplyGuard</Link>
        <nav aria-label="Sections" className="lp-links">
          <a href="#how">{c.nav.how}</a><a href="#languages">{c.nav.langs}</a><a href="#why">{c.nav.why}</a>
        </nav>
        <ThemeSwitch className="lp-theme" />
        <div className="lp-lang" role="group" aria-label="Page language">
          {PAGE_LANGUAGES.map((l) => (
            <button key={l.id} lang={l.lang} aria-pressed={language === l.id} onClick={() => choose(l.id)}>{l.label}</button>
          ))}
        </div>
      </header>

      <section className="lp-hero" aria-labelledby="lp-title">
        <ParticleWave speaking={readingPage} />
        <div className="lp-wrap lp-hero-text">
          <h1 id="lp-title" data-enter>{c.hero.title}</h1>
          <p className="lp-sub" data-enter>{c.hero.sub}</p>
          <div className="lp-actions" data-enter>
            <Link href="/desk" className="lp-btn lp-btn-primary">{c.hero.open}</Link>
            <button className="lp-btn lp-btn-secondary" aria-pressed={readingPage}
              onClick={() => readingPage ? stop() : read("page", readingScript(c), language)}>
              {readingPage ? c.hero.stop : c.hero.listen}
            </button>
          </div>
          <p className="lp-status" role="status" aria-live="polite">{status}</p>
          <p className="lp-speaks"><span>{c.hero.speaks}</span> English · <span lang="ta">தமிழ்</span> · <span lang="hi">हिन्दी</span> · Tanglish · Hinglish</p>
        </div>
      </section>

      <section id="how" className="lp-section">
        <div className="lp-wrap">
          <h2>{c.how.title}</h2>
          <ol className="lp-steps">
            {c.how.steps.map((step, i) => (
              <li key={step.title}>
                <span className="lp-index">0{i + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <p className="lp-example" lang={i === 2 ? pageLang : "ta"}>
                  {i === 0 ? "“50 கிலோ சிமெண்ட் வந்தது”" : i === 1 ? REAL_REPLIES.taReadback : REAL_REPLIES.risk[language]}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="languages" className="lp-section lp-tint">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>{c.langs.title}</h2>
            <p>{c.langs.intro}</p>
          </div>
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
                  <div className="lp-phrase">
                    <p className="lp-say" lang={active.lang}>{p.text}</p>
                    <p className="lp-meta">
                      <span>{c.langs.roles[p.role]}</span>
                      {p.after && <> · {c.langs.after} <q lang={active.lang}>{p.after}</q></>}
                    </p>
                  </div>
                  <p className="lp-result">{c.langs.outcomes[p.outcome]}</p>
                  <button className="lp-btn lp-btn-small" aria-pressed={playing}
                    onClick={() => playing ? stop() : read(id, [p.text], active.voice)}>
                    {playing ? c.langs.stop : c.langs.listen}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="why" className="lp-section">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>{c.why.title}</h2>
            <p>{c.why.body}</p>
          </div>
          <dl className="lp-reasons">
            {c.why.items.map((item) => <div key={item.title}><dt>{item.title}</dt><dd>{item.body}</dd></div>)}
          </dl>
          <p className="lp-honesty">{c.why.honesty}</p>
          <div className="lp-shot">
            <Image src="/landing/desk-at-risk.webp" alt={c.why.screenshot} width={1280} height={800} sizes="(max-width: 1280px) 92vw, 1200px" />
          </div>
        </div>
      </section>

      <section className="lp-section lp-tint" aria-labelledby="lp-figures">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2 id="lp-figures">{c.figures.title}</h2>
            <p>{c.figures.note}</p>
          </div>
          <dl className="lp-figures">
            <div><dt>{c.figures.short}</dt><dd>5,040</dd></div>
            <div><dt>{c.figures.orders}</dt><dd>2</dd></div>
            <div><dt>{c.figures.days}</dt><dd>4</dd></div>
          </dl>
          <figure className="lp-quote">
            <blockquote lang={pageLang}>{REAL_REPLIES.risk[language]}</blockquote>
            <figcaption>{c.figures.quoteLabel}</figcaption>
          </figure>
        </div>
      </section>

      <section className="lp-section lp-ink">
        <div className="lp-wrap lp-cta">
          <h2>{c.cta.title}</h2>
          <ol>{c.cta.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <Link href="/desk" className="lp-btn lp-btn-light">{c.cta.open}</Link>
        </div>
      </section>

      <footer className="lp-footer lp-wrap">
        <p>{c.footer.note} {c.footer.builtFor}</p>
        <p><Link href="/desk">Production desk</Link> · <Link href="/field">Field recorder</Link></p>
      </footer>
    </div>
  );
}

"use client";
// Landing page. Composition follows 11x.com (inspo: 11x-com): black banner, full-bleed photo hero with a
// giant weight-500 headline, centred section openers, cards with floating UI chips, a dark band with
// marquee chips and a cream product card, an audio player, a pastel results bento and a photo footer.
// Colours: Scaler × Wispr Flow hackathon palette (see landing.css).

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReplyLanguage } from "@/voice/languages";
import { COPY, LANGUAGE_NAMES, readingScript, REAL_REPLIES, SPEECH_MODES } from "./copy";
import { useReadAloud } from "./useReadAloud";

const PAGE_LANGUAGES: { id: ReplyLanguage; label: string; lang: string }[] = [
  { id: "en", label: "EN", lang: "en-IN" },
  { id: "ta", label: "தமிழ்", lang: "ta" },
  { id: "hi", label: "हिन्दी", lang: "hi" },
];
const STORAGE_KEY = "supplyguard.landing.language";
const isLanguage = (v: string | null): v is ReplyLanguage => v === "en" || v === "ta" || v === "hi";
/** Every verified phrase, for the marquee rows. */
const ALL_PHRASES = SPEECH_MODES.flatMap((m) => m.phrases.filter((p) => p.text.length > 4).map((p) => ({ text: p.text, lang: m.lang })));
// Each row repeats its phrases so one set is always wider than the screen (no gap while scrolling).
const ROWS = [0, 1, 2].map((r) => { const row = ALL_PHRASES.filter((_, i) => i % 3 === r); return [...row, ...row]; });
const BARS = Array.from({ length: 56 }, (_, i) => 18 + Math.round(Math.abs(Math.sin(i * 1.7) * 52 + Math.sin(i * 0.45) * 22)));

export function Landing() {
  const [language, setLanguage] = useState<ReplyLanguage>("en");
  const [mode, setMode] = useState(SPEECH_MODES[0].id);
  const [tab, setTab] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const { state, read, stop } = useReadAloud();
  const c = COPY[language];
  const pageLang = PAGE_LANGUAGES.find((l) => l.id === language)!.lang;
  const active = SPEECH_MODES.find((m) => m.id === mode)!;

  useEffect(() => {
    // ?lang=ta or ?lang=hi gives a shareable link per language; otherwise use the last choice.
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (isLanguage(fromUrl)) setLanguage(fromUrl);
    else {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (isLanguage(saved)) setLanguage(saved);
      } catch { /* storage is optional */ }
    }
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function choose(next: ReplyLanguage) {
    stop();
    setLanguage(next);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* storage is optional */ }
  }

  const readingPage = state.status === "reading" && state.id === "page";
  const status = state.status === "reading" && state.id === "page"
    ? c.listen.progress.replace("{n}", String(state.part)).replace("{m}", String(state.total))
    : state.status === "missing" ? c.listen.missing.replace("{lang}", LANGUAGE_NAMES[language][state.language])
      : state.status === "unsupported" ? c.listen.unsupported : "";
  const togglePage = () => readingPage ? stop() : read("page", readingScript(c), language);
  const progress = readingPage ? state.part / state.total : 0;

  return (
    <div className="lp" lang={pageLang}>
      <p className="lp-banner">{c.banner} <span aria-hidden>↗</span></p>

      <header className={`lp-nav${scrolled ? " lp-nav-solid" : ""}`}>
        <Link href="/" className="lp-brand"><Logo /> SupplyGuard</Link>
        <nav aria-label="Sections" className="lp-links">
          <a href="#how">{c.nav.how}</a><a href="#why">{c.nav.why}</a><a href="#languages">{c.nav.langs}</a>
        </nav>
        <div className="lp-nav-end">
          <div className="lp-lang" role="group" aria-label="Page language">
            {PAGE_LANGUAGES.map((l) => (
              <button key={l.id} lang={l.lang} aria-pressed={language === l.id} onClick={() => choose(l.id)}>{l.label}</button>
            ))}
          </div>
          <Link href="/desk" className="lp-pill lp-pill-light lp-nav-cta">{c.nav.open}</Link>
        </div>
      </header>

      {/* 1 · Hero */}
      <section className="lp-hero" aria-labelledby="lp-title">
        <Image src="/production-hall.webp" alt="" fill priority sizes="100vw" className="lp-hero-img" />
        <div className="lp-hero-inner lp-wrap">
          <h1 id="lp-title">{c.hero.title}</h1>
          <hr />
          <p className="lp-hero-sub">{c.hero.sub}</p>
          <div className="lp-actions">
            <Link href="/desk" className="lp-pill lp-pill-light">{c.hero.open}</Link>
            <button className="lp-pill lp-pill-glass" onClick={togglePage} aria-pressed={readingPage}>
              <span aria-hidden>{readingPage ? "■" : "▶"}</span> {readingPage ? c.listen.stop : c.hero.listen}
            </button>
          </div>
          <p className="lp-status" role="status" aria-live="polite">{status}</p>
        </div>
        <div className="lp-strip">
          <div className="lp-strip-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="lp-strip-set" aria-hidden={copy === 1}>
                <span className="lp-strip-label">{c.hero.strip}</span>
                {["English", "தமிழ்", "हिन्दी", "Tanglish", "Hinglish"].map((l) => <span key={l}>{l}</span>)}
                <span className="lp-strip-brand">Wispr Flow</span><span className="lp-strip-brand">Scaler</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2 · Meet the desk: two tall cards with floating UI chips */}
      <section className="lp-section lp-white">
        <div className="lp-wrap lp-center">
          <h2>{c.meet.title}</h2>
          <p className="lp-lead">{c.meet.body}</p>
          <Link href="/desk" className="lp-pill lp-pill-ink">{c.meet.cta}</Link>
        </div>
        <div className="lp-wrap lp-duo">
          <article className="lp-person">
            <div className="lp-portrait lp-portrait-a">
              <div className="lp-chips"><span className="lp-chip">{c.meet.cards[0].name}</span><span className="lp-chip"><i className="lp-dot lp-dot-live" /> {c.meet.chips.listening}</span></div>
              <div className="lp-float" lang="ta">
                <span className="lp-float-tag">{c.meet.chips.wispr}</span>
                <p className="lp-float-big">“50 கிலோ சிமெண்ட் வந்தது”</p>
                <p className="lp-float-sub">{REAL_REPLIES.taReadback}</p>
                <div className="lp-float-actions" lang={pageLang}><span className="lp-mini lp-mini-blue">{c.meet.chips.yes}</span><span className="lp-mini">{c.meet.chips.no}</span></div>
              </div>
            </div>
            <h3>{c.meet.cards[0].name} <span>– {c.meet.cards[0].role}</span></h3>
            <p>{c.meet.cards[0].body}</p>
            <Link href="/desk" className="lp-arrow">{c.meet.link} <span aria-hidden>→</span></Link>
          </article>
          <article className="lp-person">
            <div className="lp-portrait lp-portrait-b">
              <div className="lp-chips"><span className="lp-chip">{c.meet.cards[1].name}</span><span className="lp-chip"><i className="lp-dot lp-dot-warn" /> {c.meet.chips.atRisk}</span></div>
              <div className="lp-float">
                <span className="lp-float-tag">{c.meet.chips.late}</span>
                <p className="lp-float-big lp-num">ORD-241 · ORD-242</p>
                <p className="lp-float-sub" lang={pageLang}>{REAL_REPLIES.risk[language]}</p>
                <div className="lp-float-actions"><span className="lp-mini lp-mini-blue">{c.meet.chips.optionA}</span><span className="lp-mini">{c.meet.chips.optionB}</span></div>
              </div>
            </div>
            <h3>{c.meet.cards[1].name} <span>– {c.meet.cards[1].role}</span></h3>
            <p>{c.meet.cards[1].body}</p>
            <Link href="/desk" className="lp-arrow">{c.meet.link} <span aria-hidden>→</span></Link>
          </article>
        </div>
      </section>

      {/* 3 · How it works: three feature cards with mini UI */}
      <section id="how" className="lp-section lp-sand">
        <div className="lp-wrap lp-center">
          <h2>{c.how.title}</h2>
          <p className="lp-lead">{c.how.body}</p>
        </div>
        <div className="lp-wrap lp-features">
          <article>
            <div className="lp-mock">
              <span className="lp-mock-label"><i className="lp-dot lp-dot-live" /> {c.how.demo.speaking}</span>
              <div className="lp-wave" aria-hidden>{BARS.slice(0, 28).map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
            </div>
            <h3>{c.how.steps[0].title}</h3><p>{c.how.steps[0].body}</p>
          </article>
          <article>
            <div className="lp-mock">
              <p className="lp-bubble">“Four hundred kilograms of Fe500 rebar received…”</p>
              <div className="lp-float-actions"><span className="lp-mini lp-mini-blue">{c.meet.chips.yes}</span><span className="lp-mini lp-mini-line">{c.meet.chips.no}</span></div>
            </div>
            <h3>{c.how.steps[1].title}</h3><p>{c.how.steps[1].body}</p>
          </article>
          <article>
            <div className="lp-mock">
              <div className="lp-bars-row"><span>A</span><i style={{ width: "64%" }} className="lp-ok" /><small>ORD-241 ✓ · ORD-242 ✓</small></div>
              <div className="lp-bars-row"><span>B</span><i style={{ width: "88%" }} className="lp-late" /><small>ORD-241 ✓ · ORD-242 → 9 Dec</small></div>
            </div>
            <h3>{c.how.steps[2].title}</h3><p>{c.how.steps[2].body}</p>
          </article>
        </div>
      </section>

      {/* 4 · Why Wispr Flow: dark band, marquee of real phrases, cream product card with tabs */}
      <section id="why" className="lp-section lp-dark">
        <div className="lp-wrap lp-center">
          <p className="lp-kicker">{c.why.kicker}</p>
          <h2>{c.why.title}</h2>
          <p className="lp-lead">{c.why.body}</p>
          <Link href="/desk" className="lp-pill lp-pill-light">{c.why.cta}</Link>
        </div>
        <div className="lp-marquee" aria-label={c.nav.langs}>
          {ROWS.map((row, r) => (
            <div key={r} className={`lp-marquee-row${r === 1 ? " lp-reverse" : ""}`}>
              {[0, 1].map((dup) => (
                <div key={dup} className="lp-marquee-set" aria-hidden={dup === 1}>
                  {row.map((p, i) => <span key={i} className="lp-tagchip" lang={p.lang}><i className="lp-dot" /> {p.text}</span>)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="lp-wrap">
          <div className="lp-product">
            <span className="lp-pilltag">{c.why.tag}</span>
            <h2>{c.why.cardTitle}</h2>
            <p>{c.why.cardBody}</p>
            <figure className="lp-shot">
              <Image src="/landing/desk-at-risk.webp" alt={c.why.screenshot} width={1280} height={800} sizes="(max-width: 900px) 92vw, 1000px" />
            </figure>
            <div className="lp-tabsrow" role="tablist" aria-label={c.why.kicker}>
              {c.why.tabs.map((t, i) => (
                <button key={t.title} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className="lp-tabcol">
                  <strong>{t.title}</strong><span>{t.body}</span>
                </button>
              ))}
            </div>
            <p className="lp-honesty">{c.why.honesty}</p>
          </div>
          <p className="lp-partners"><span>{c.why.builtFor}</span> <b>Scaler</b> <span aria-hidden>×</span> <b>Wispr Flow</b> <span className="lp-partners-sep" aria-hidden>·</span> <b>India Runs on Voice</b></p>
        </div>
      </section>

      {/* 5 · Listen: read-aloud player (11x "Listen to Julian") */}
      <section className="lp-section lp-white">
        <div className="lp-wrap lp-listen">
          <div className="lp-listen-art" aria-hidden>
            <Image src="/production-hall.webp" alt="" fill sizes="240px" />
          </div>
          <div>
            <h2>{c.listen.title}</h2>
            <p className="lp-lead">{c.listen.body}</p>
            <div className={`lp-player${readingPage ? " lp-playing" : ""}`}>
              <div className="lp-player-wave" aria-hidden>
                {BARS.map((h, i) => <i key={i} style={{ height: `${h}%` }} className={i / BARS.length < progress ? "lp-played" : ""} />)}
              </div>
              <button className="lp-play" onClick={togglePage} aria-pressed={readingPage} aria-label={readingPage ? c.listen.stop : c.listen.play}>
                <span aria-hidden>{readingPage ? "■" : "▶"}</span>
              </button>
            </div>
            <div className="lp-player-foot">
              <div className="lp-lang lp-lang-light" role="group" aria-label={c.listen.readIn}>
                <span className="lp-lang-label">{c.listen.readIn}</span>
                {PAGE_LANGUAGES.map((l) => (
                  <button key={l.id} lang={l.lang} aria-pressed={language === l.id} onClick={() => choose(l.id)}>{l.label}</button>
                ))}
              </div>
              <p className="lp-status lp-status-dark" role="status" aria-live="polite">{status}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 6 · Languages: verified phrases with Listen buttons */}
      <section id="languages" className="lp-section lp-paper">
        <div className="lp-wrap lp-center">
          <span className="lp-pilltag">{c.langs.kicker}</span>
          <h2>{c.langs.title}</h2>
          <p className="lp-lead">{c.langs.intro}</p>
          <div className="lp-tabs" role="tablist" aria-label={c.nav.langs}>
            {SPEECH_MODES.map((m) => (
              <button key={m.id} role="tab" id={`lp-tab-${m.id}`} aria-selected={mode === m.id} aria-controls="lp-phrases"
                lang={m.lang} onClick={() => setMode(m.id)}>{m.label}</button>
            ))}
          </div>
        </div>
        <ul id="lp-phrases" className="lp-wrap lp-phrases" role="tabpanel" aria-labelledby={`lp-tab-${active.id}`}>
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
                <p className="lp-result">{c.langs.outcomes[p.outcome]}</p>
                <button className="lp-listen" aria-pressed={playing} onClick={() => playing ? stop() : read(id, [p.text], active.voice)}>
                  <span aria-hidden>{playing ? "■" : "▶"}</span> {playing ? c.langs.stop : c.langs.listen}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 7 · Results bento (engine output only, no invented proof) */}
      <section className="lp-section lp-fade">
        <div className="lp-wrap lp-center">
          <span className="lp-pilltag">{c.impact.tag}</span>
          <h2>{c.impact.title}</h2>
          <p className="lp-note">{c.impact.note}</p>
        </div>
        <div className="lp-wrap lp-bento">
          <div className="lp-tile lp-tile-blue"><strong className="lp-num">5,040</strong><span>{c.impact.short}</span><small>Bay Cement Supply · OPC</small></div>
          <div className="lp-tile lp-tile-lilac"><strong className="lp-num">2</strong><span>{c.impact.orders}</span><small>ORD-241 · ORD-242</small></div>
          <figure className="lp-tile lp-tile-quote">
            <blockquote lang={pageLang}>“{REAL_REPLIES.risk[language]}”</blockquote>
            <figcaption><Logo /> {c.impact.quoteLabel}</figcaption>
          </figure>
          <div className="lp-tile lp-tile-sand"><strong>{c.impact.engine}</strong><span>{c.impact.engineNote}</span></div>
          <figure className="lp-tile lp-tile-quote lp-tile-wide">
            <blockquote><b>{c.impact.optionA}</b> {c.impact.optionANote}.</blockquote>
          </figure>
          <div className="lp-tile lp-tile-orange"><strong className="lp-num">4</strong><span>{c.impact.days}</span><small>26 → 30 Nov</small></div>
        </div>
      </section>

      {/* 8 · CTA card and glass footer over the photo */}
      <footer className="lp-foot">
        <Image src="/production-hall.webp" alt="" fill sizes="100vw" className="lp-foot-img" />
        <div className="lp-wrap lp-foot-inner">
          <div className="lp-cta">
            <div>
              <h2>{c.cta.title}</h2>
              <ol>{c.cta.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <Link href="/desk" className="lp-pill lp-pill-ink">{c.cta.open}</Link>
            </div>
            <div className="lp-cta-art"><Image src="/landing/desk-at-risk.webp" alt="" fill sizes="(max-width: 900px) 90vw, 440px" /></div>
          </div>
          <div className="lp-glass-grid">
            <div className="lp-glass lp-glass-brand"><Logo /> SupplyGuard</div>
            <nav className="lp-glass" aria-label={c.footer.product}>
              <strong>{c.footer.product}</strong>
              <Link href="/">{c.footer.landing}</Link><Link href="/desk">{c.footer.desk}</Link>
              <Link href="/field">{c.footer.field}</Link><Link href="/controller">{c.footer.controller}</Link>
            </nav>
            <div className="lp-glass">
              <strong>{c.footer.speaks}</strong>
              <span>English · தமிழ் · हिन्दी</span><span>Tanglish · Hinglish</span>
            </div>
            <div className="lp-glass lp-glass-note"><p>{c.footer.note}</p><p>{c.footer.builtFor}</p></div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <svg className="lp-logo" viewBox="0 0 24 24" aria-hidden width="22" height="22">
      <rect x="2" y="9" width="3" height="6" rx="1.5" /><rect x="7" y="5" width="3" height="14" rx="1.5" />
      <rect x="12" y="2" width="3" height="20" rx="1.5" /><rect x="17" y="7" width="3" height="10" rx="1.5" />
    </svg>
  );
}

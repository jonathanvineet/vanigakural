# PLAN: SUPPLYGUARD (Round 2 build)

## Fit check: BLOCKED, `ROUND2_BRIEF.md` missing

`ROUND2_BRIEF.md` was not in the repo at the start of the build (27 Nov 2026). Per the build prompt we **do not guess** the Round 2 problem statement or judging criteria. Only M0 has been done. When the brief is added, fill in:

- What the brief requires: _TBD_
- What it scores (judging criteria = acceptance test): _TBD_
- Submission must contain (repo / deployed link / video / write-up / ...): _TBD_
- How SUPPLYGUARD maps to it, and any changes (log in DECISIONS.md): _TBD_

## Timeline (submission 29 Nov 2026, cut-off [SUBMISSION_TIME])

Owner key: **A = Vineet (P1, core/data)**, **B = [PERSON_2] (P2, UI/demo/docs)**.

| When | Milestone |
|---|---|
| Day 1 (27 Nov) | M0, M1, M2 (Wispr end to end) |
| Day 2 (28 Nov) AM | M3 |
| Day 2 (28 Nov) PM | M4 |
| 29 Nov, ≥ a few hours before cut-off | M5, submit early |

## M0, foundation (~1h)
- [x] A: Next.js + TS + Tailwind scaffold, vitest, module folders
- [x] A: Contracts in `src/contracts/` (event, domain, voice/session, selectors)
- [x] A: Seed data, `now()` clock, `Repository` interface, config
- [x] A: Mocks: `createMockSelectors(scenario)`, `useMockVoiceSession()`
- [x] A: Docs skeleton, `.env.example`, `/api/wispr-token` (untested), `/api/extract` stub
- [ ] A: **Wispr spike**: get key from organisers, hit token route, send one WAV to `client_api`, print text (blocked: no key)
- [ ] A+B: Add `ROUND2_BRIEF.md`, then write the Fit check above

## M1, vertical slice (A ~4h, B parallel on UI)
- [x] A: localStorage + in-memory `Repository`, reset, JSON export
- [x] A: Engine: stock, EDD scheduling, shortfall, risk, recovery (pure, tested). Section 8 targets reproduced (see DECISIONS)
- [x] A: Local extractor (regex, EN number words, fuzzy match, Tamil/Hindi date words) + role permissions
- [x] A: Typed sentence → extract → confirm → save → state updates (`VoiceController`, real `useVoiceSession()`, `useAppStore()`, `/dev` harness)
- [ ] A: Manual check of `/dev` in a real browser (Chrome extension was not connected this session)
- [ ] B: Dashboard, order cards, recovery card, confirmation card, role switcher, event log view, labels

## M2, voice in/out (A ~4h, B ~3h)
- [ ] A: `wav.ts` (16 kHz mono PCM WAV + tests), level meter, Wispr client + token cache + 401 retry, warm-up
- [ ] A: Web Speech fallback, `Transcriber` interface, VoiceSession state machine, real `useVoiceSession()`
- [ ] B: Push-to-talk button, level meter + "too quiet", engine chip, editable transcript, TTS wrapper with 15s cap

## M3, languages and noise (A ~4h, B testing)
- [ ] A: Tamil/Hindi number words, Tanglish/Hinglish, kal tense, relative dates, fuzzy confirm, low-confidence path
- [ ] A: `/api/extract` LLM extractor + fallback
- [ ] B: Phrase list + run TESTS.md matrix through Wispr on a real phone (quiet + noisy)
- [ ] A: Tune `language` hints + `dictionary_context` from results

## M4, demo and polish (B lead ~4h)
- [ ] B: Run demo player (scripted, offline, progress bar, skip/stop)
- [ ] A: Resilience: offline, unsent-input buffer, retry, error states
- [ ] B: Event log export, labels, mobile layout pass, empty/error states

## M5, ship
- [ ] A: Deploy to Vercel, env vars
- [ ] B: Rehearse twice, PITCH.md, backup demo video, submission checklist from brief
- [ ] A+B: Freeze, submit early

## Cut-list (in order if late)
1. TTS language toggle  2. Event export  3. Second recovery option  4. Browser-STT fallback  5. Wispr WebSocket streaming

**Never cut:** Wispr Flow as primary STT, confirmation before save, offline demo, risk engine.

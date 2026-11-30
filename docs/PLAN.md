# PLAN: Vanigakural (Round 2 build)

## Round 2 startup requirements

`ROUND2_BRIEF.md` requires a public GitHub repository, `docker-compose.yml` with an exposed app port, and a main screen that starts without keys or a `.env` file. The checkout now includes a Compose service on port 3000 and the dashboard supports typed and scripted operation with empty credentials. Repository visibility is a submission check for the team. The supplied brief excerpt covers startup requirements.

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
- [x] A+B: Record the supplied Round 2 startup requirements and map them to the build

## M1, vertical slice (A ~4h, B parallel on UI)
- [x] A: localStorage + in-memory `Repository`, reset, JSON export
- [x] A: Engine: stock, EDD scheduling, shortfall, risk, recovery (pure, tested). Section 8 targets reproduced (see DECISIONS)
- [x] A: Local extractor (regex, EN number words, fuzzy match, Tamil/Hindi date words) + role permissions
- [x] A: Typed sentence → extract → confirm → save → state updates (`VoiceController`, real `useVoiceSession()`, `useAppStore()`, `/dev` harness)
- [ ] A: Manual check of `/dev` in a real browser (Chrome extension was not connected this session)
- [x] B: Dashboard, orders, recovery, confirmation, role switcher, event log and source labels

## M2, voice in/out (A ~4h, B ~3h)
- [x] A: 16 kHz mono PCM WAV, Wispr REST client, token cache and single 401 retry
- [x] A: Browser speech and typed fallback, voice state transitions and real `useVoiceSession()`
- [x] B: Start/stop recording, level meter, too-quiet feedback, source labels, transcript editing and capped listen button

## M3, languages and noise (A ~4h, B testing)
- [x] A: Selected Tamil/Hindi number words, mixed-language dates, fuzzy confirmation and low-confidence handling
- [x] A: `/api/extract` structured extraction with Zod validation and local fallback
- [ ] B: Phrase list + run TESTS.md matrix through Wispr on a real phone (quiet + noisy)
- [ ] A: Tune `language` hints + `dictionary_context` from results

## M4, demo and polish (B lead ~4h)
- [x] B: Offline demo player with progress and stop
- [x] A: Offline extraction, preserved input, retry and error states
- [x] B: Event export, source labels, responsive layout and status states

## M5, ship
- [x] A: Add Dockerfile, Compose service and optional environment template
- [x] A: Verify the Compose image starts on port 3000 with empty credentials
- [ ] B: Rehearse twice, PITCH.md, backup demo video, submission checklist from brief
- [ ] A+B: Freeze, submit early

## Cut-list (in order if late)
1. TTS language toggle  2. Event export  3. Second recovery option  4. Browser-STT fallback  5. Wispr WebSocket streaming

**Never cut:** Wispr Flow as primary STT, confirmation before save, offline demo, risk engine.

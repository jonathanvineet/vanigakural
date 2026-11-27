# HANDOFF

_Last updated: 27 Nov 2026, end of M1 core (Claude Code session, Vineet). Nothing committed: Vineet commits and pushes._

## Current state
M0 and the P1 half of M1 are done. Type something on `/dev` and it is extracted, read back, confirmed and saved, and the risk, recovery options and log update. All section 8 engine targets are reproduced and unit-tested. `ROUND2_BRIEF.md` is **still empty**, and M1 was started at Vineet's request without it.

## Done since last handoff
- `src/engine/`: `simulate()` (Mon–Fri, EDD, pro-rata reservation), `applyEvent()`, `buildRecoveryScenarios()` (A: alt supplier, B: reschedule), `answerQuery()`
- `src/nlu/`: English number words (0–1000 round-trip tested, "one fifty"), Jaro-Winkler fuzzy matching (threshold 0.82), date resolver (EN plus naalai/indru/kal by tense/parso, weekdays, chrono), local extractor, readback
- `src/data/`: `MemoryRepository`, `LocalStorageRepository`, `AppStore` (the only writer; `commitConfirmed` is the sole state-changing path)
- `src/voice/controller.ts`: VoiceSession state machine (confirm/reject/correct, role check, low confidence, offline extractor fallback, supplier delay → risk → "Want recovery options?" → read A/B → approve)
- `src/voice/useVoiceSession.ts`: real `useVoiceSession()` (same shape as the mock, plus `awaiting` and `resubmitEdited`) and `useAppStore()` (selectors, approve/reject option, read options, reset, export)
- `src/app/dev/page.tsx`: P1 dev harness, not the product UI
- `src/mocks/selectors.ts` now returns real engine output for the 3 fixed scenarios
- 79 unit tests passing; typecheck, lint and build clean

## Key numbers (engine, 26 Nov)
After the Kumar Traders 3-day delay: shortfall 180, ORD-104 finishes 7 Dec (2 days late), ORD-107 9 Dec (1 day late), line stalls 30 Nov, so the warning lead is **4 days** (not 8). Option A: both on time. Option B: ORD-104 on time (4 Dec), ORD-107 moves to 9 Dec.

## In progress (branch, files)
Nothing in progress. All changes are uncommitted in the working tree on `main`.

## Next 3 tasks
1. **Vineet:** open `/dev` in Chrome and run the demo sentences by hand (the browser extension wasn't connected, so this hasn't been clicked through). Then commit.
2. **Vineet:** get the Wispr key, run the M0 spike, then start M2 (`wav.ts`, Wispr client, token cache, fallback chain, wire `startTalking`/`stopTalking`).
3. **[PERSON_2]:** build `src/ui/` on `useVoiceSession()` + `useAppStore()` (real), or on `createMockSelectors(scenario)` for fixed states. Read `controller.getSnapshot().awaiting` to know what a yes/no answers.

## Known bugs / limits
- `startTalking()` only shows a notice (M2).
- `/api/extract` is still a 501 stub, so the local extractor is used (M3).
- Tamil/Hindi **number words** aren't in yet (M3). Digits work in Tanglish/Hinglish.
- Future-dated "stock_received" ("naalai 50 sheets varum") updates the matching PO's date. With no supplier and more than one PO, it asks which supplier.
- The demo copy "Warned 8 days" won't match: the engine computes 4. Use the computed value.

## Decisions needed from the other person
- Ack the additive contract change `FactoryState.plan` (see DECISIONS.md).
- OK with a Mon–Fri week and pro-rata reservation? These are what make the demo targets hold.

## How to run and test right now
```bash
npm install
npm run dev                     # http://localhost:3000/dev  (typed slice)
npm run typecheck && npm test   # 79 tests
```
Try on `/dev` (Owner role):
1. "Two hundred M6 rivets received from Kumar Traders", then "yes"
2. "Aluminium sheets will arrive three days late", then "yes", then "option A"

Then click Reset demo data.

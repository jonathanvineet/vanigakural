# HANDOFF

_Last updated: 27 Nov 2026, end of M0 (Claude Code session, Vineet)._

## Current state
M0 is done. **We are blocked on `ROUND2_BRIEF.md`**. It was missing, so per the build prompt nothing beyond M0 was built. The app runs and shows a placeholder page backed by mock engine output.

## Done since last handoff
- Next.js 15 (App Router) + TS + Tailwind 4 scaffold, vitest, `npm run typecheck` / `npm test`
- Frozen contracts in `src/contracts/` (`event.ts`, `domain.ts`, `voice.ts`)
- Seed (`src/data/seed.ts`), clock `now()` fixed to Thu 26 Nov 2026 IST (`src/data/clock.ts`), `Repository` interface, `src/config.ts`
- Mocks: `createMockSelectors("baseline" | "after_delay" | "after_option_a")`, `useMockVoiceSession()`
- `/api/wispr-token` (written, **untested**: no key), `/api/extract` (501 stub)
- Docs skeletons

## In progress (branch, files)
Nothing. Everything is on `main`.

## Next 3 tasks
1. **Team:** paste the Round 2 brief into `ROUND2_BRIEF.md`, then rerun Claude to write the Fit check and continue with M1.
2. **Vineet:** get the Wispr Flow API key from the organisers, put it in `.env.local`, run the M0 spike.
3. **[PERSON_2]:** start the `src/ui/` screens against `src/mocks/` now. This doesn't depend on the brief unless the brief changes the product.

## Known bugs
- Mock dates in `src/mocks/selectors.ts` are placeholders, not engine-computed. With the suggested parameters (calendar days, partial pro-rata start), a 3-day PO delay may **not** make ORD-104 late. M1 must tune this (e.g. working days, a later start, or a smaller PO) and log the result.

## Decisions needed from the other person
- PO-311 quantity (provisionally 200 sheets).
- Whether production days are working days (Mon–Sat) or calendar days.

## How to run and test right now
```bash
npm install
cp .env.example .env.local   # fill WISPR_API_KEY etc. when available
npm run dev                  # http://localhost:3000
npm run typecheck && npm test
```
Mic and Wispr are not verified yet, because there is no key and no voice code.

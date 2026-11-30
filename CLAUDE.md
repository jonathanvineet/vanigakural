# CLAUDE.md: rules for any Claude session in this repo

- **Read `docs/HANDOFF.md` first. Update it last**, before ending any session.
- `docs/ROUND2_BRIEF.md` overrides the original build prompt. Its judging criteria are the acceptance test.
- Stack (decided): Next.js App Router + TypeScript + Tailwind, zod, chrono-node, vitest. Mobile-first at 390px. Keep dependencies few.
- **Contracts in `src/contracts/` are frozen.** Changes need both people and a line in `docs/DECISIONS.md`.
- Folder ownership: P1 (Vineet) owns `contracts/ data/ engine/ nlu/ voice/ app/api/`. P2 owns `ui/`, the page routes and the docs. `useVoiceSession()` and `Selectors` are the only seam.
- **Never save a quantity the user has not confirmed.**
- **The LLM only extracts. It never does arithmetic or risk logic.** All numbers and dates come from `src/engine/`.
- **Wispr Flow is the primary STT.** `WISPR_API_KEY` stays server-side. The browser only ever sees the short-lived JWT.
- Never label typed, fallback or scripted text as Wispr.
- All relative dates go through `now()` in `src/data/clock.ts`.
- Every figure shown is labelled illustrative demo data. No WhatsApp, payments, supplier APIs or real auth.
- After each milestone: `npm run typecheck && npm test`, run the app, and update `docs/HANDOFF.md` + the `docs/PLAN.md` checkboxes.
- **Never run `git commit` or `git push`.** The humans do all committing and pushing. Leave changes in the working tree.
- Be honest in docs: say what is mocked, untested or illustrative.

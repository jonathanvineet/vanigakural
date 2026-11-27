# DECISIONS

One line each: date: decision (reason).

- 2026-11-27: `ROUND2_BRIEF.md` missing at start, so only M0 was built (the build prompt says not to guess the brief).
- 2026-11-27: Next.js 15.5 + React 19 + Tailwind 4 via create-next-app. Vitest 5 for unit tests (fast, no config overhead).
- 2026-11-27: `@types/node` bumped to ^24 (vitest 5 peer requirement).
- 2026-11-27: zod v4 for schemas (current major).
- 2026-11-27: Kumar Traders open PO = PO-311, 200 aluminium sheets, due 30 Nov. **Provisional** (the brief gives no quantity). M1 may tune it.
- 2026-11-27: Added `extractor` (llm | local | scripted) and `final_values` to `LoggedEvent` (needed to show which extractor ran, and to prove unconfirmed values never persist).
- 2026-11-27: Unit enum kept as `units | sheets` as specified. Rivets use `units`.
- 2026-11-27: Role permissions: staff = stock_received/stock_shortage; production = material_used; owner = all; query/confirmation allowed for everyone (so anyone can ask "which orders are at risk?").
- 2026-11-27: Fuzzy threshold 0.82, low-confidence threshold 0.6, TTS cap 35 words / 15s, all in `src/config.ts`.
- 2026-11-27: Engine parameters (ORD-104 200 sheets / 4 days, ORD-107 100 sheets / 3 days) still to be tuned in M1 against the section 8 targets.

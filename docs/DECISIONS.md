# DECISIONS


One line each: date: decision (reason).

- 2026-11-30: Add Parakeet as the optional local English speech provider. Extend transcription provenance with `parakeet` for desk logs and shared field submissions. Auto and multilingual modes keep their existing provider path.

- 2026-11-28: Add browser-local schema onboarding with validated mock workspace blueprints and workspace-scoped stock, activity and speech vocabulary. Widen event IDs for generated mock catalog entries. Keep uploaded files outside persisted state.

- 2026-11-28: Extend the event enums and order inputs for the fictional casting yard. Keep the aluminium fixture for regression and use a separate browser storage key for the new yard. See [PRECAST_DATA_PLAN.md](PRECAST_DATA_PLAN.md).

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
- 2026-11-27: Started M1 without `ROUND2_BRIEF.md` at Vineet's request. Fit check still pending.
- 2026-11-27: Engine tuned to hit section 8 targets: **Mon–Fri working week**, capacity 1 production-day/day, preemptive EDD, partial pro-rata progress, and on-hand/incoming material **reserved pro-rata by remaining need** (`plan.allocation = "pro_rata"`). With Mon–Sat or "all stock to the first order", a 3-day delay does not make ORD-104 late, and Option B has nothing to change.
- 2026-11-27: Final parameters kept as suggested: ORD-104 200 sheets / 4 days, ORD-107 100 sheets / 3 days, PO-311 200 sheets due 30 Nov. Results: baseline both on time; after delay (PO to 3 Dec) shortfall 180, ORD-104 finishes 7 Dec (2 late), ORD-107 9 Dec (1 late); Option A (180 from Chennai Metal Mart, arrives 28 Nov) both on time; Option B (priority allocation, ORD-107 deferred) ORD-104 on time 4 Dec, ORD-107 moves to 9 Dec.
- 2026-11-27: "Production impact" = first working day the line idles for lack of material (30 Nov) → **warning lead 4 days**, computed. The prompt's "8 days" text is not reproduced; the demo card must show the computed value.
- 2026-11-27: Contract change (additive): `FactoryState.plan` (`allocation`, `deferred_order_ids`) so Option B can be approved and persisted. Needs [PERSON_2]'s ack.
- 2026-11-27: Shortfall "in time" rule: an open PO counts as in time if it arrives on or before the material's first stall date in the simulation.
- 2026-11-27: Supplier delay is applied without a yes/no (it is not a quantity), as section 6 step 2 specifies. Stock, shortage and usage always need a confirmation.
- 2026-11-27: `stock_received` with a supplier reduces that supplier's matching open PO (no double counting). `stock_shortage` reduces the matching open PO, otherwise writes down on-hand stock.
- 2026-11-27: "Friday" / "next Monday" resolve to the coming occurrence (Thu 26 Nov → Fri 27, Mon 30).
- 2026-11-27: "N days late" never sets `date` (chrono would read it as "in N days").
- 2026-11-27: Event verbs and stopwords are excluded from fuzzy name matching ("arrived" scored 0.79 against "rivet").
- 2026-11-27: A new update while a readback is unanswered marks the old one `rejected`; it is never saved.
- 2026-11-29: Wispr client checked against api-docs.wisprflow.ai: `app.type: "ai"` is valid; `properties` omitted (deprecated, ignored when `context` is sent). Added the documented warm-up (`GET /dash/warmup_dash`, no auth, at most once per 60 s, when recording starts with a key set), one retry on 5xx, and specific 400/413 messages.
- 2026-11-29: `/api/extract` checked against the Claude API docs: `output_config.format` json_schema needs no beta header; numeric limits are unsupported in the schema, so stripping `minimum`/`maximum` and re-validating with Zod is correct. Kept raw `fetch` rather than adding `@anthropic-ai/sdk` on submission day; switch to the SDK after the hackathon.
- 2026-11-29: Spoken replies are split into ≤35-word parts at sentence ends (`src/voice/speech.ts`). "Listen" plays one part per press. The demo auto-speaks the first part of each reply when a matching voice exists.
- 2026-11-29: The demo ends on a computed "Warned N days before production impact" card (N = engine `warning_lead_days` at the at-risk step, currently 4).
- 2026-11-30: Landing page at `/`; the production dashboard moved to `/desk`. The PWA keeps id `/` but starts at `/desk`, and the service worker caches `/`, `/desk` and `/field`. "Local demo" in the shared controller links to `/desk`.
- 2026-11-30: Landing palette is taken from the Scaler × Wispr Flow hackathon page's own CSS variables: ink `#1a1a1a`, cream `#ffffeb`, paper `#f1f0ec`, Scaler blue `#0041ca`/`#0033a3`, Wispr lilac `#f0d7ff`, green `#034f46`, pink `#ffbcf2`, orange `#ffa946`. Layout follows the 11x.com full-bleed hero (inspo reference `11x-com`). Fonts: system grotesk for the hero, the bundled DM Serif Text for section titles; no new font downloads.
- 2026-11-30: Landing copy is in English, Tamil and Hindi (`src/ui/landing/copy.ts`). Every example phrase on the page is run through the real controller in `copy.test.ts`, so the page only promises what the app does. Tamil/Hindi copy was written by Claude and needs a native speaker's review.
- 2026-11-30: Read-aloud uses the device's own voices (`speechSynthesis`), one ≤35-word part at a time. Romanised Tanglish/Hinglish phrases are read by an Indian-English voice.
- 2026-11-30: Landing redesigned with the Inspo MCP against the full 11x.com capture: single grotesk at weight 500 (h1 line-height .88, tracking -.045em; loosened for Tamil/Hindi), radii 16/24, 80–128 px section rhythm. Proof sections use engine output only (no testimonials); the owner quote is the app's real risk reply.
- 2026-11-30: Landing made minimal per the ui-ux-pro-max and taste-skill rules: dropped violet/lilac, gradients, marquees, floating-chip cards and the photo hero; one effect only (canvas particle waveform, still on phones/touch/reduced motion); headline names the product and buyer with one hard fact. The taste-skill package itself was not installed (third-party `npx` install left to the team).
- 2026-11-30: App pages (`/desk`, `/controller`, `/field`) replace the drifting flower photo with `src/ui/DotField.tsx`: a faint dot grid that parts and brightens around a mouse pointer, springs back, and stops animating once settled. Touch screens, phones, reduced motion, a hidden tab and the desk's pause button all get a still grid. `dashboard-flower.webp` is no longer precached.
- 2026-11-30: App redesign (`/desk`, `/controller`, `/field`) to the landing's system after taste-skill / ui-ux-pro-max review: light Wispr cream ground, ink type, one Scaler-blue accent, amber `#a8430a` for risk, one sans face, one radius, one button pair. Removed the dark theme, flower photo, dot field, photo card, serif display and the motion pause button (it only paused decoration). PWA theme colour is now cream.
- 2026-11-30: The desk's visual anchor is `src/ui/PlanBoard.tsx`: day columns from today to the last due date, order bars from projected start to finish with due ticks and the overrun past due in amber, open deliveries at their expected date (dashed ghost at the promised date when moved), weekends hatched (the line runs Mon–Fri), and a "line stalls" rule at the engine's first impact date. All marks come from engine output.
- 2026-11-30: Renamed the product to **Vanigakural** in everything people see (titles, headers, install name, offline message, export files, Wispr app context, docs). Kept internal identifiers so saved data and pilot data survive: `supplyguard.*` storage keys, the service-worker cache prefix and `SUPPLYGUARD_BUILD`, `.supplyguard-data`, `SUPPLYGUARD_SCHEMA_TEST_FILE`, and the Compose service name.
- 2026-11-30: Themes: System (default), Light, Dark and Night. Night is dim and warm with no blue light, for night shifts. The choice is stored per device (`supplyguard.theme`) and applied by a head script before first paint (`src/ui/theme.ts`, tested).
- 2026-11-30: The desk header is now a React Bits–style dock pinned to the top (`src/ui/Dock.tsx`; items grow downward, labels and menus open below), built without the `motion` dependency: magnification by pointer distance, hover labels, menus for Language (EN/தமிழ்/हिन्दी, also sets the reply language), Working as and Theme. Phones show 7 items (Materials and Shared controller are left out) and no magnification.
- 2026-11-30: Desk labels are translated into Tamil and Hindi (`src/ui/deskCopy.ts`). Engine explanations (order reasons) and recovery titles are still English.
- 2026-11-30: Selects use a drawn chevron with even padding instead of the native arrow.

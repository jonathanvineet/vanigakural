# SUPPLYGUARD implementation plan

_Prepared 28 Nov 2026 from the supplied project idea, the repository documentation, and the current source tree._

**Implementation update.** The startup requirements are now in `ROUND2_BRIEF.md`. The dashboard, typed workflow, offline demo, provider adapters and Compose setup have been implemented. Use `PLAN.md` and `HANDOFF.md` for current verification and remaining live-provider work. The comparison below records the starting baseline.

## 1. Executive decision

The current product direction is correct. Keep SUPPLYGUARD focused on one fictional component factory and ship one excellent loop:

> A worker speaks a supplier or stock update through Wispr Flow, confirms the extracted facts, and the owner immediately sees which orders are at risk and can approve a recovery plan.

The deterministic factory model, risk engine, confirmation rules, recovery scenarios, local persistence, and typed vertical slice already exist. The critical remaining work is the voice integration, product UI, demo resilience, real-device validation, and submission polish.

Do **not** expand the hackathon build into a general ERP. Voice order creation, supplier reliability scoring, split-order optimisation, multi-factory support, real supplier integrations, WhatsApp, payments, and authentication belong after the core demo is reliable.

## 2. Source-of-truth hierarchy

1. The official Round 2 problem statement and judging criteria, once added to `ROUND2_BRIEF.md`.
2. Safety and architecture constraints in `CLAUDE.md` and recorded decisions in `DECISIONS.md`.
3. The supplied project idea for product intent and pitch.
4. This plan for implementation order.
5. `HANDOFF.md` for the latest implementation status.

The supplied project idea is a product brief, not a substitute for the missing official Round 2 rules. Submission format, judging weights, deadline time, and mandatory Wispr requirements still need to be copied into `ROUND2_BRIEF.md` from the hackathon dashboard.

## 3. Idea-to-build comparison

| Project idea capability | Current state | Decision |
|---|---|---|
| Voice is the primary operational interface | Not implemented; `startTalking()` only shows a notice | **P0: must ship** with Wispr clearly identified as the transcription engine |
| Convert stock, usage and supplier speech into events | Implemented for typed/scripted input through the local extractor | Keep; add Wispr transcript input and online extraction fallback |
| Confirm facts before changing stock | Implemented and unit-tested | Preserve as a non-negotiable invariant |
| Orders, materials, suppliers and deliveries model | Implemented for one seeded factory | Keep fixed for the demo |
| Predict shortages and affected orders | Implemented by the deterministic simulation engine | Surface clearly in the dashboard; do not move this logic into an LLM |
| Answer “what breaks next?” | Engine output exists; no polished command centre | **P0: must ship** as the main dashboard story |
| Alternative supplier recommendation | Implemented as Option A with an unverified-supplier warning | Keep and show assumptions prominently |
| Production rescheduling | Implemented as Option B | Keep if UI time allows; Option A is the stronger demo path |
| Voice capture of new customer orders | Not supported; contracts use fixed order IDs | Defer from the hackathon critical path; use existing orders as imported/seeded data |
| Split a customer order | Not implemented | Defer; current alternative-supplier and reschedule options are sufficient |
| Supplier reliability | No history or score model | Defer; show verified/unverified status only |
| Owner command centre | Main page is a mock placeholder; `/dev` is functional but not product UI | **P0: must ship** |
| Tamil/Hindi/English mixed speech | Dates and some keywords work; non-English number words are missing | Add the small phrase set needed by the test matrix after Wispr works |
| Offline/failure resilience | Local extraction, preserved input, retry and localStorage exist | Add an offline scripted demo and visible engine/fallback labels |
| Real external supplier actions | Explicitly absent | Keep out of scope and say “approved and logged; nothing was sent” |

## 4. Documentation reconciliation

- `HANDOFF.md` is the closest description of the code, but its statement that changes are uncommitted is stale because the current working tree is clean.
- `README.md` is materially stale: the engine, extraction, persistence and typed vertical slice are implemented.
- `PLAN.md` has useful milestones, but its opening says only M0 is done; M1 core is also done.
- `ROUND2_BRIEF.md` remains empty, so official acceptance criteria are unknown.
- `DEMO_SCRIPT.md` has the right narrative but still lacks the live pitch and automated player.
- `TESTS.md` defines the correct manual voice matrix, but no real-device results have been recorded.
- `PITCH.md` is a good skeleton and accurately avoids claiming unvalidated adoption or integrations.
- `VOICE_BUILD_LOG.md` is empty because Wispr has not yet been used to build or test the application.
- `DECISIONS.md` is consistent with the implemented engine and should remain the record for model assumptions.

## 5. Delivery plan

### Phase 0 — Re-establish a verified baseline

**Goal:** Know that the existing core is healthy before UI and voice changes begin.

Tasks:

1. Install dependencies with `npm install`.
2. Run `npm run typecheck`, `npm test`, `npm run lint`, and `npm run build`.
3. Start the app and manually execute the typed `/dev` flow:
   - “Two hundred M6 rivets received from Kumar Traders” → confirm.
   - “Aluminium sheets will arrive three days late.”
   - Ask for recovery options and approve Option A.
4. Reset demo data and verify that localStorage, event log and decisions clear.
5. Record any failures before changing behaviour.

Acceptance:

- All automated checks pass.
- Baseline starts with both orders on time.
- The delay creates a 180-sheet shortfall and two at-risk orders.
- Option A returns both orders to on-time status.
- No unconfirmed quantity changes inventory.

### Phase 1 — Build the owner command centre

**Goal:** Replace the mock home page with a credible 390 px product experience backed by the real store.

Primary files:

- `src/app/page.tsx`
- new components under `src/ui/`
- `src/app/globals.css`
- existing `useVoiceSession()` and `useAppStore()` hooks

Required UI:

1. Header with factory name, active role and a persistent “Illustrative demo data” label.
2. “What breaks next?” hero showing severity, first impact date and computed warning lead.
3. At-risk order cards with due date, projected finish, lateness and a plain-language reason.
4. Material position card showing on-hand, required, incoming and shortfall.
5. Voice/input composer with push-to-talk, level state, transcript, edit and type-instead fallback.
6. Confirmation card that makes quantity, material, supplier and action obvious.
7. Recovery cards showing outcome, assumptions, unverified supplier state and approve/reject actions.
8. Recent event/decision log with source labels such as Wispr, typed, fallback and scripted.
9. Reset-demo control and a compact advanced/debug view; keep `/dev` available for diagnostics.
10. Loading, empty, error, mic-denied, offline and low-confidence states.

Acceptance:

- The full typed flow is usable without visiting `/dev`.
- No horizontal overflow at 390 px.
- Red/amber/green state is not the only status signal; text and icons communicate meaning.
- Every calculated number comes from selectors/engine output.
- Every demo figure is labelled illustrative.

### Phase 2 — Integrate Wispr Flow end to end

**Goal:** Make real speech the primary path rather than a decorative button.

Tasks:

1. Obtain and configure `WISPR_API_KEY` server-side.
2. Verify the current Wispr API contract against official documentation before relying on the existing token route.
3. Test `/api/wispr-token` with a real key and confirm the organization key never reaches the browser.
4. Introduce a `Transcriber` interface so Wispr, browser fallback and scripted input share one result shape.
5. Add microphone permission handling and 16 kHz mono audio capture/encoding.
6. Implement a Wispr client with token caching, refresh-before-expiry and one refresh/retry on 401.
7. Connect transcription states to the existing controller:
   `LISTENING → TRANSCRIBING → EXTRACTING → CONFIRMING/SAVED`.
8. Preserve the original Wispr transcript and metadata in `LoggedEvent`.
9. Add audio-level and too-quiet detection.
10. Add a clear fallback chain:
    Wispr → browser speech where available → editable typed input.
11. Never label browser, typed or scripted input as Wispr.

Acceptance:

- On a real phone, holding/tapping the microphone produces a Wispr transcript and a structured event.
- The UI identifies the actual transcription engine.
- Mic denial exposes type-instead without losing the attempted workflow.
- A failed Wispr request retains audio/transcript context and presents a retry or fallback.
- No server API key appears in client bundles, logs or network responses.

### Phase 3 — Harden extraction and multilingual phrases

**Goal:** Reliably handle the phrases used in the live demo and manual matrix.

Tasks:

1. Implement `/api/extract` with forced structured JSON and `ExtractedEventSchema` validation.
2. Add a client extractor that calls `/api/extract` and falls back to `extractLocal()` on network, server or validation failure.
3. Keep all arithmetic, scheduling and recovery logic outside the LLM.
4. Add the Hindi and Tamil number words required by `TESTS.md`, including `do sau` and `irupathu`.
5. Test mixed-language material and supplier names using the catalog dictionary context.
6. Ensure low-confidence extraction requests clarification instead of guessing.
7. Ensure edited transcripts retain the immutable raw transcript and record final corrected values.
8. Add route and fallback tests for malformed LLM output, missing credentials and timeouts.

Acceptance:

- All ten phrases in `TESTS.md` either extract correctly or enter the intended clarification path.
- Online extraction failures transparently use the local extractor.
- Unvalidated model output never reaches `AppStore.commitConfirmed()`.
- A spoken correction is read back and still requires a final yes.

### Phase 4 — Build the resilient demo path

**Goal:** The story remains demonstrable if Wi-Fi, Wispr or the microphone fails.

Tasks:

1. Add a “Run demo” player using `engine: "scripted"`, with visible progress, pause/stop and reset.
2. Script the canonical sequence:
   - receive 200 M6 rivets and confirm;
   - report the aluminium shipment three days late;
   - reveal 180-sheet shortfall and two at-risk orders;
   - read recovery options;
   - approve Option A;
   - show both orders on time and the logged decision.
3. Keep scripted timing short enough for a 90-second presentation.
4. Add concise spoken replies using browser TTS only if it is stable; visible text remains authoritative.
5. Ensure the warning card says the engine-computed four days, not the earlier eight-day copy.
6. Add JSON export only after the core flow is stable.

Acceptance:

- The scripted demo works fully offline after the app has loaded.
- It can be stopped and reset without leaving stale pending confirmations.
- Scripted entries are visibly labelled “Demo,” never “Wispr.”
- Live and scripted paths produce the same risk and recovery results.

### Phase 5 — Real-device QA and tuning

**Goal:** Replace assumptions with measured evidence.

Tasks:

1. Run every `TESTS.md` phrase on a real Android phone at approximately 390 px.
2. Test quiet, noisy and far-from-microphone cases.
3. Record exact Wispr transcript, extraction result, latency and pass/fail honestly.
4. Test no key, expired/401 token, offline mode, mic denial and low confidence.
5. Tune language hints, dictionary context, fuzzy threshold and quiet threshold from results—not intuition.
6. Run accessibility checks: keyboard navigation, focus visibility, labels, contrast and reduced motion.
7. Repeat typecheck, unit tests, lint and production build.

Acceptance:

- The two live-demo phrases pass repeatedly on the target phone.
- All failure modes have a usable visible recovery path.
- `TESTS.md` contains real results rather than expected-only rows.
- No console errors occur in the canonical live or scripted demo.

### Phase 6 — Ship and document accurately

**Goal:** Produce a submission that does not overclaim.

Tasks:

1. Add the official hackathon brief, judging criteria, submission fields and deadline to `ROUND2_BRIEF.md`.
2. Update `README.md` to reflect the actual implementation, setup, demo steps, architecture and known limitations.
3. Reconcile the milestone checkboxes in `PLAN.md`.
4. Finish `PITCH.md` and `DEMO_SCRIPT.md` around the verified workflow.
5. Populate `VOICE_BUILD_LOG.md` only with work genuinely dictated through Wispr.
6. Deploy to Vercel, configure server-only environment variables, and run a production smoke test.
7. Record a backup demo video and rehearse both the live and offline paths.
8. Update `HANDOFF.md` last with exact checks, deployment URL, remaining risks and rollback/demo instructions.

Acceptance:

- The deployed build completes both live and scripted flows.
- Documentation distinguishes implemented, mocked, untested and illustrative elements.
- The pitch never claims live supplier communication, proven commercial demand or real forecasts.
- Submission requirements from the official brief are all checked off.

## 6. Recommended execution order

The dependency chain is:

```text
Verified baseline
  ├─ Product UI ───────────────┐
  └─ Wispr integration ────────┤
                               ↓
                  Extraction/language hardening
                               ↓
                    Offline demo + resilience
                               ↓
                    Real-device QA and tuning
                               ↓
                       Deploy and submit
```

If two people are working:

- **Core/voice owner:** baseline, Wispr, extraction, audio and automated tests.
- **UI/demo owner:** command centre, confirmation/recovery views, demo player, mobile QA and pitch.
- Integrate at the existing `useVoiceSession()` and `Selectors` seams; avoid simultaneous edits to the frozen contracts.

## 7. Scope cuts if time is short

Cut in this order:

1. TTS and language-specific spoken replies.
2. JSON export polish.
3. LLM extraction, provided the local extractor handles every demo phrase.
4. Option B UI; retain Option A and keep the engine code tested.
5. Non-demo Tamil/Hindi vocabulary.
6. Browser speech fallback; always retain typed and scripted fallbacks.

Never cut:

- Wispr as the demonstrated primary transcription path.
- Confirmation before any quantity is saved.
- The deterministic risk engine and visible “what breaks next?” result.
- The alternative-supplier recovery result and its unverified warning.
- A reliable offline scripted demo.
- Honest source labels and illustrative-data disclaimers.

## 8. Post-hackathon backlog

These features better satisfy the full project vision but should follow the focused demo:

1. Replace fixed order/material/supplier enums with tenant-scoped identifiers.
2. Add voice-created customer orders and bill-of-material templates.
3. Add partial/split-order optimisation and capacity constraints beyond one line.
4. Build supplier reliability metrics from actual delivery history.
5. Move from localStorage to authenticated multi-user persistence and audit logs.
6. Add factory-specific calendars, shifts, lead times and configurable allocation policies.
7. Add integrations only with explicit authorization and clear action confirmation.
8. Validate the workflow and willingness to pay with Ambattur manufacturers before claiming product-market fit.

## 9. Definition of done for the hackathon build

SUPPLYGUARD is ready when a judge can:

1. Open the deployed mobile page and understand the current factory state immediately.
2. Speak a supplier-delay update through Wispr Flow.
3. See the exact transcript and structured interpretation.
4. Observe the computed shortfall, impacted orders and days-before-impact warning.
5. Ask for recovery options and approve Option A.
6. See the plan return to on time, with the decision logged and no false claim that an order was sent.
7. Repeat the same story through the offline demo if live services fail.


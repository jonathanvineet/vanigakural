# HANDOFF

## Name, themes, dock (30 Nov 2026)

- The product is **Vanigakural** everywhere people see it. Internal `supplyguard.*` keys are unchanged so saved data survives.
- Themes: System / Light / Dark / Night (warm, no blue light) on every page, remembered per device.
- The desk header is a top dock: home, sections, Language (EN/தமிழ்/हिन्दी; translates the desk and sets the reply language), Working as, Theme. Items grow downward, and hover labels and menus open below the dock.
- Still English in Tamil/Hindi mode: engine explanations like "Finishes Wed 2 Dec, 3 days before due" and recovery option titles.

## Landing page (30 Nov 2026)

`/` is the landing page; the production dashboard is at `/desk` (the installed app starts there). Redesigned to be minimal after review against the ui-ux-pro-max and taste-skill rule sets: ink on Wispr Flow cream with one Scaler-blue accent, no violet, no gradients, no marquees or scroll fade-ins, real product output only.

- **One effect:** `src/ui/landing/ParticleWave.tsx`, a canvas dot-matrix voice waveform. On desktop with a mouse it assembles once on load, breathes, scatters away from the cursor on a spring (dots near the pointer turn blue), and pulses while **Listen to this page** is reading. It pauses when off screen or in a hidden tab. Phones, touch screens and reduced motion get one still frame, and the page keeps only the essentials there (the dashboard screenshot is hidden).
- Copy in English, Tamil and Hindi (`?lang=ta|hi` or the switch). Read-aloud uses the device's voices, ≤35 words per part.
- Every example phrase and every quoted app reply is checked against the real controller in `src/ui/landing/copy.test.ts`.
- Checked by driving Chrome over CDP at 1440×900 (assembly, rest, cursor interaction), 1024×768 and 390×844: no horizontal overflow, canvas sized correctly at each width. Not checked: real speech output, and a native read of the Tamil/Hindi copy.
- App pages (`/desk`, `/controller`, `/field`) were redesigned to the same light system as the landing page. No decorative background: the desk leads with a plan board (`src/ui/PlanBoard.tsx`) that draws the schedule, deliveries and the stall day from engine output. Every panel and control was kept; only the motion pause button went, as nothing on the page moves any more.
- **If `localhost:3000` still shows the old dashboard at `/`:** an offline service worker from an earlier production run is serving its cached copy. Press the update button in the dashboard's banner, or DevTools → Application → Service workers → Unregister, then reload.

## PWA (30 Nov 2026)

Production builds generate the manifest icons and a versioned service worker. On the dashboard, **Available offline** means the worker controls the page. Offline mode keeps the app shell, typed updates, and local risk simulation available. ERP and speech provider requests bypass the worker cache. See [PWA.md](PWA.md) for install and deployment checks.

Verified with headless Chrome on the Next.js and Docker production builds. The dashboard reopened offline, saved a confirmed rebar receipt, recalculated risk after a cement delay, and kept both changes after reload. A simulated replacement worker waited for confirmation before reload and left a draft in a second tab intact. Physical Android and iPhone home-screen installation still needs a device check.

_Updated 29 Nov 2026 (code review pass). Nothing committed: Vineet commits and pushes._

## Run the key-free build

`docker compose up --build` starts the app at http://localhost:3000. The local development alternative is `npm ci` followed by `npm run dev`. The homepage uses the real store, and `/dev` remains available as a typed diagnostic harness.

The dashboard exposes order risk, materials, recovery outcomes, role selection, inventory confirmation, transcript edits, activity export and reset. The offline scripted demo submits the same events through the controller and labels every transcript as Demo.

The default scenario is now Harbour Precast Works. Mock project, casting plan, order, inventory, recipe, drawing and supplier rows are in `src/data/precast/rows.json`. The projection and SQL export are documented in `PRECAST_DATA_PLAN.md`. The app uses a separate browser storage key and the previous aluminium scenario remains available to regression tests.

**Onboard** builds a separate browser-local mock workspace from SQL table definitions or a JSON schema manifest. Precast and general manufacturing layouts are supported. Review matched tables and fictional record counts before creating the workspace. The importer does not execute the dump or save its rows. See `ONBOARDING_PLAN.md` for supported mappings and the sample.

`GET /api/erp/orders` is an optional, authenticated read endpoint. The REST adapter uses a server-configured URL and field mapping to fetch orders at request time. Vendor adapters can implement the same contract. The tests use mocked ERP responses. Live verification requires the selected ERP and its read-only access details. See `ERP_INTEGRATION.md`.

## Voice and extraction

The Wispr adapter records bounded audio, encodes mono 16 kHz PCM WAV, and uses a server-minted client JWT with refresh and one retry on 401. Missing Wispr configuration offers browser speech when supported. Failed recordings can be retried, followed by browser speech or typing. The typed and scripted paths work with no provider keys.

Local extraction supports English and selected Tamil/Hindi phrases. Optional Anthropic extraction handles less confident inputs with Zod-validated structured output. Inventory quantities require confirmation. A confirmed future receipt updates the quantity and date on a single matching purchase order. Recovery approvals are limited to the Owner demo role.

The dashboard saves separate input and reply language preferences. Wispr takes Indian English, Tamil, Hindi, Tanglish or Hinglish hints, while browser recognition uses one locale. Confirmations, risk summaries and recovery replies are available in English, Tamil and Hindi. The Listen button requires a matching browser voice. The written reply works without a voice or key. The scheduling data and event schema are shared across all modes.

Auto is the default input mode. Named speaker profiles are local to the browser and independent of factory roles. Three matching usable voice updates establish a usual mode. Later changes are suggested when three of the latest five usable updates agree. Auto keeps the Wispr shortlist open to language switches and uses the usual locale for browser fallback. The profile history stores language labels, and does not use audio or voiceprints to identify a speaker.

## Verified

- Typecheck, lint, and 121 automated tests passed with the optional supplied-dump check enabled. The onboarding checks cover file validation, schema matching, separate workspace persistence and the generated manufacturing workflow. Provider tests use mocks.
- Compose built and started on port 3000 with no `.env` or `.env.local`. The homepage and its stylesheet returned HTTP 200, and the Wispr status endpoint reported that it was unconfigured.
- Reviewed the precast dashboard at 390 px and 1280 px in the local dev build. The automated demo shows a 5,040 kg cement shortfall before Option A brings both lots back on track.

## Review pass, 29 Nov
- Wispr client verified against the docs: warm-up call added, one retry on 5xx, clear 400/413 messages.
- Spoken replies are split into ≤35-word parts. The offline demo speaks replies and ends on the computed "Warned 4 days" card.
- "Voice by Wispr Flow" label near the mic. The Wispr chip shows latency and detected language. Illustrative-data labels are on every figure card, plus a footer.
- Remaining English-only controller replies are now localised (role denial, re-ask prompts).
- 118 tests, typecheck, lint, build pass. The standalone server (what the Docker image runs) starts with no env file: `/` 200, CSS 200, Wispr and extraction routes report not configured.
- **Not verified here:** `docker compose up` (Docker isn't installed on this machine) and a click-through in Chrome (extension not connected).

## Before submission
- **Make the GitHub repo public.** `api.github.com/repos/jonathanvineet/vanigakural` returned 404 on 29 Nov, which means private (or not pushed).

- Configure optional credentials for a controlled live demo and complete the real-phone matrix in `TESTS.md`. Confirm the vendor responses, microphone permissions and code-switched transcripts on the target phone.
- Confirm GitHub repository visibility and rehearse the pitch. The submitted Compose build should use empty credentials.
- Keep the scheduling assumptions in `DECISIONS.md`. The demo uses a Monday–Friday working week and pro-rata stock allocation until an approved recovery changes it.

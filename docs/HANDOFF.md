# HANDOFF

## Landing page (30 Nov 2026)

`/` is now a landing page; the production dashboard is at `/desk` (installed app starts there). The page covers what SupplyGuard is, why it needs Wispr Flow, and verified example phrases in English, Tamil, Hindi, Tanglish and Hinglish, each with a Listen button. A page language switch (EN / தமிழ் / हिन्दी, or `?lang=ta|hi`) translates the whole page, and **Read this page aloud** reads it in that language with the device's voices. Colours come from the Scaler × Wispr Flow hackathon page; the layout follows 11x.com.

- Checked in headless Chrome at 1440 px and a true 390 px viewport, in English, Tamil and Hindi. Tamil/Hindi needed looser line-height and no letter-spacing; that is in `src/app/landing.css`.
- Not checked: actual speech output (headless has no voices). Try Read aloud on a phone with Tamil and Hindi voices installed.
- Tamil and Hindi copy needs a native speaker's read-through.
- Restored the fix for the risk summary starting with lowercase "two orders are at risk" (lost in an earlier reset), with a test.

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

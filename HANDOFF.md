# HANDOFF

_Updated 28 Nov 2026._

## Run the key-free build

`docker compose up --build` starts the app at http://localhost:3000. The local development alternative is `npm ci` followed by `npm run dev`. The homepage uses the real store, and `/dev` remains available as a typed diagnostic harness.

The dashboard exposes order risk, materials, recovery outcomes, role selection, inventory confirmation, transcript edits, activity export and reset. The offline scripted demo submits the same events through the controller and labels every transcript as Demo.

## Voice and extraction

The Wispr adapter records bounded audio, encodes mono 16 kHz PCM WAV, and uses a server-minted client JWT with refresh and one retry on 401. Missing Wispr configuration offers browser speech when supported. Failed recordings can be retried, followed by browser speech or typing. The typed and scripted paths work with no provider keys.

Local extraction supports English and selected Tamil/Hindi phrases. Optional Anthropic extraction handles less confident inputs with Zod-validated structured output. Inventory quantities require confirmation. A confirmed future receipt updates the quantity and date on a single matching purchase order. Recovery approvals are limited to the Owner demo role.

The dashboard saves separate input and reply language preferences. Wispr takes Indian English, Tamil, Hindi, Tanglish or Hinglish hints, while browser recognition uses one locale. Confirmations, risk summaries and recovery replies are available in English, Tamil and Hindi. The Listen button requires a matching browser voice. The written reply works without a voice or key. The scheduling data and event schema are shared across all modes.

Auto is the default input mode. Named speaker profiles are local to the browser and independent of factory roles. Three matching usable voice updates establish a usual mode. Later changes are suggested when three of the latest five usable updates agree. Auto keeps the Wispr shortlist open to language switches and uses the usual locale for browser fallback. The profile history stores language labels, and does not use audio or voiceprints to identify a speaker.

## Verified

- Typecheck, lint, and 111 automated tests passed. Fixtures cover native and mixed extraction, confirmations and corrections, recovery decisions, voice selection, and speaker profile learning and persistence. Provider tests use mocks.
- Compose built and started on port 3000 with no `.env` or `.env.local`. The homepage and its stylesheet returned HTTP 200, and the Wispr status endpoint reported that it was unconfigured.
- Reviewed the rendered Compose dashboard at 390 px and 1280 px. The automated full demo shows the 180-sheet shortfall and the four-day warning, then restores both orders to on track after Option A.

## Before submission

- Configure optional credentials for a controlled live demo and complete the real-phone matrix in `TESTS.md`. Confirm the vendor responses, microphone permissions and code-switched transcripts on the target phone.
- Confirm GitHub repository visibility and rehearse the pitch. The submitted Compose build should use empty credentials.
- Keep the scheduling assumptions in `DECISIONS.md`. The demo uses a Monday–Friday working week and pro-rata stock allocation until an approved recovery changes it.

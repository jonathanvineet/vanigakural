# Vanigakural

A voice-first, mobile-first prototype that warns small Indian component manufacturers about supplier delays before production stops. Staff record or type short updates, confirm inventory changes, and see which orders are at risk and how recovery options affect them.

Built for "India Runs on Voice" (Scaler × Wispr Flow), Track 04: Livelihoods and small business.

> All data is **illustrative demo data** for Harbour Precast Works, a fictional precast yard.

## Run the judge build

```bash
docker compose up --build
```

Open http://localhost:3000 for the landing page (what Vanigakural is, why it uses Wispr Flow, example phrases in English, Tamil, Hindi, Tanglish and Hinglish, and a read-aloud button). The production dashboard is at http://localhost:3000/desk. Add `?lang=ta` or `?lang=hi` to the landing URL for Tamil or Hindi. Compose starts without an environment file. The dashboard, typed updates, and offline scripted demo work without keys. The microphone offers browser speech if the Wispr key is missing and the browser supports speech recognition.

## Local development
```bash
npm ci
npm run dev
```

Use `.env.local` for optional values in local development and `.env` for optional Compose values. Use localhost or HTTPS for microphone capture.

| Env var | Purpose |
|---|---|
| `WISPR_API_KEY` | Wispr Flow org key, server only. Used to mint short-lived client JWTs |
| `ANTHROPIC_API_KEY` | Optional online extraction for phrases the local extractor cannot resolve confidently |
| `ANTHROPIC_MODEL` | Model ID supporting structured JSON outputs. Required to enable online extraction |

## Test
```bash
npm run typecheck && npm test && npm run lint && npm run build
```

## Try the demo

Open the production desk at `/desk` and select **Run offline demo**. The demo confirms a partial rebar delivery, reports a three-day cement delay, shows the 5,040 kg shortfall affecting both casting lots, and approves the illustrative recovery purchase. Try “Bay Cement Supply cement will arrive three days late” as Owner to see the warning manually. Open **Open supplier deliveries** to compare promised dates with current ETAs. Use **Activity** to review, export, or reset the demo.

The [precast data plan](docs/PRECAST_DATA_PLAN.md) explains the schema mapping, assumptions, and how to export the same mock rows to SQL.

## Onboard a mock workspace

Select **Onboard** and choose a SQL schema export or JSON schema manifest. Review the matched tables, name the workspace, and create it. Use **Try sample schema** to preview an example without a file. Onboarding stays in the browser and uses fictional orders and inventory. The default demo remains available in the **Workspace** selector. See the [onboarding plan](docs/ONBOARDING_PLAN.md) for formats and supported mappings.

## Live ERP orders

The optional `GET /api/erp/orders` endpoint supports a server-configured read-only ERP adapter. See [ERP integration](docs/ERP_INTEGRATION.md) for configuration, response mapping, and vendor-specific adapter requirements.

## Install and work offline

The production build can be installed as a PWA. After the first successful online load, wait for **Available offline**. Typed updates, the mock workspace, and the risk engine are available when disconnected. See the [PWA guide](docs/PWA.md) for Android and iOS installation, offline checks, and updates.

## Shared controller and field phone

Set a private `FIELD_CONTROLLER_KEY` of at least 16 characters in `.env` for Compose, or `.env.local` for a local Next.js server. Start the app, sign in at `/controller`, and create a one-time field enrollment in **Enroll and manage field phones**. Open `/field` on the phone using the same HTTPS origin. See the [field install steps](docs/PWA.md#install-the-field-recorder).

The shared pilot uses one seeded factory and a single application instance. Compose stores its state on the `workspace-data` volume. The key-free demo and local schema onboarding remain available at `/desk`, with separate browser-local data.

## Speech languages

For English speech on your own server, see the [NVIDIA Parakeet setup](docs/PARAKEET.md).

Speech starts in **Auto**. On a shared phone, open **Speech settings** to add a named speaker, then use the **Speaker** selector when handing off the phone. Profiles and the last selected speaker are saved in this browser. The factory role is managed separately.

After three matching usable recordings, Auto remembers a usual input mode. If three of the latest five usable recordings suggest a different mode, the app asks before switching. Wispr still receives all three language hints in Auto so a speaker can change languages mid-session. Browser recognition uses a single locale, chosen from the profile when available. Open **Speech settings** to override the input mode or change it before retrying a failed Wispr transcription.

Choose **Reply in** independently for each speaker. The app renders confirmations, risk summaries, and recovery replies in Indian English, Tamil, or Hindi. Select **Listen** to hear the reply using a matching browser voice. If that voice is unavailable, the same reply remains visible.

To try Tamil without credentials, select Tamil replies, type `௫௦ கிலோ சிமெண்ட் வந்தது`, check the readback, then type `ஆம்` to save or `இல்லை` to discard. For Hindi, try `५० किलो सीमेंट मिला`, then `हाँ` or `नहीं`.

## Known limits
- One seeded factory with local browser storage. Approvals simulate a plan change and log the decision.
- The local extractor supports English numbers and selected Tamil and Hindi phrases. Live provider and phone tests require credentials and are tracked in `docs/TESTS.md`.

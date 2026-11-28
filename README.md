# SUPPLYGUARD

A voice-first, mobile-first prototype that warns small Indian component manufacturers about supplier delays before production stops. Staff record or type short updates, confirm inventory changes, and see which orders are at risk and how recovery options affect them.

Built for "India Runs on Voice" (Scaler × Wispr Flow), Track 04: Livelihoods and small business.

> All data is **illustrative demo data** for a fictional factory (Ambattur Components).

## Run the judge build

```bash
docker compose up --build
```

Open http://localhost:3000. Compose starts without an environment file. The dashboard, typed updates, and offline scripted demo work without keys. The microphone offers browser speech if the Wispr key is missing and the browser supports speech recognition.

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

Select **Run offline demo** on the home screen. The demo logs and confirms a rivet receipt, reports the aluminium supplier delay, shows the 180-sheet shortfall and both at-risk orders, and approves the illustrative recovery purchase. To try it manually, type “Aluminium sheets will arrive three days late” as Owner and review the recovery choices. Use the Activity panel to review, export, or reset demo data.

## Speech languages

Speech starts in **Auto**. On a shared phone, open **Speech settings** to add a named speaker, then use the **Speaker** selector when handing off the phone. Profiles and the last selected speaker are saved in this browser. The factory role is managed separately.

After three matching usable recordings, Auto remembers a usual input mode. If three of the latest five usable recordings suggest a different mode, the app asks before switching. Wispr still receives all three language hints in Auto so a speaker can change languages mid-session. Browser recognition uses a single locale, chosen from the profile when available. Open **Speech settings** to override the input mode or change it before retrying a failed Wispr transcription.

Choose **Reply in** independently for each speaker. The app renders confirmations, risk summaries, and recovery replies in Indian English, Tamil, or Hindi. Select **Listen** to hear the reply using a matching browser voice. If that voice is unavailable, the same reply remains visible.

To try Tamil without credentials, select Tamil replies, type `௫௦ எம் ௬ ரிவெட்டுகள் வந்தன`, check the readback, then type `ஆம்`. You can also answer `இல்லை` to discard. For Hindi, try `५० एम६ रिवेट मिले`, then `हाँ` or `नहीं`. Use the material quantity you actually intend to record.

## Known limits
- One seeded factory with local browser storage. Approvals simulate a plan change and log the decision.
- The local extractor supports English numbers and selected Tamil and Hindi phrases. Live provider and phone tests require credentials and are tracked in `TESTS.md`.

# SUPPLYGUARD

A voice-first, mobile-first prototype that warns small Indian component manufacturers about supplier delays before production stops. Staff speak short updates in English, Tamil, Hindi or a mix. **Wispr Flow** transcribes them, the app confirms a structured event, and a deterministic engine recomputes which orders are at risk and what the recovery options are.

Built for "India Runs on Voice" (Scaler × Wispr Flow), Track 04: Livelihoods and small business.

> All data is **illustrative demo data** for a fictional factory (Ambattur Components).

## Status
M0 (scaffold, contracts, seed, mocks). See `PLAN.md` and `HANDOFF.md`.

## Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

| Env var | Purpose |
|---|---|
| `WISPR_API_KEY` | Wispr Flow org key, server only. Used to mint short-lived client JWTs |
| `ANTHROPIC_API_KEY` | Extraction in `/api/extract` |
| `ANTHROPIC_MODEL` | Model id for extraction |

## Test
```bash
npm run typecheck && npm test
```

## Demo steps
_TBD (M4). See `DEMO_SCRIPT.md`._

## Known limits
- Single factory, no auth, localStorage only.
- Voice, engine and extraction are not built yet (mocks only).

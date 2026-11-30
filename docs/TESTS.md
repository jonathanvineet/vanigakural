# TESTS: manual voice test matrix

Run on a real phone (Chrome Android, ~390px) through Wispr Flow. Record **actual** results, including misses. No result is filled in until it has been run. The phrases below are legacy extraction fixtures. For the live precast dashboard use the receipt and delay in `DEMO_SCRIPT.md` and the Tamil and Hindi examples in `../README.md`.

The automated suite covers the key-free demo, local extraction, WAV encoding, edited transcript provenance, missing credentials, mocked Wispr token refresh and invalid provider output. Real-device results are recorded separately below.

| # | Phrase (spoken) | Lang hint | Room | Expected extraction | Wispr text | Pass/Fail |
|---|---|---|---|---|---|---|
| 1 | Two hundred M6 rivets received from Kumar Traders | en | quiet | stock_received, m6_rivet, 200 | | |
| 2 | Kumar Traders sheets 3 days late | en | quiet | supplier_delay, kumar_traders, delay 3 | | |
| 3 | only 150 sheets arrived, 50 missing | en | noisy | stock_shortage, aluminium_sheet, 50 | | |
| 4 | நாளைக்கு 50 sheets வரும் | ta / en,ta,hi | quiet | stock_received (expected), 50, 2026-11-27 | | |
| 5 | kal 200 aayenge | hi / en,ta,hi | quiet | qty 200, 2026-11-27 | | |
| 6 | kal 200 aaya tha | hi | quiet | qty 200, 2026-11-25 | | |
| 7 | aluminum sheets do sau aaye | hi / mixed | noisy | aluminium_sheet, 200 | | |
| 8 | irupathu rivets | ta | quiet | m6_rivet, 20 | | |
| 9 | Which orders are at risk this week? | en | noisy | query | | |
| 10 | (whisper / far from mic) | en | noisy | "too quiet" warning shown | | |

## Failure modes
| Case | Expected | Pass/Fail |
|---|---|---|
| No WISPR_API_KEY | Shows key-not-set notice and offers browser speech where supported. Typed input remains available | |
| Wispr 401 | One token refresh + retry | |
| Offline | Local extractor, input kept, retry button | |
| Mic denied | Type-instead box | |
| Confidence < 0.6 | "I didn't catch that…" + editable transcript | |

## Multilingual rollout and phone checks

1. Verify Tamil and Hindi transcription and readback with two speakers per language, using native script, transliterations, and English material names. Keep the transcript and score the action, material, quantity, supplier, and date individually.
2. Run Tanglish and Hinglish on the same phrases in a noisy room. Record whether numbers such as 15 and 50 survive transcription and extraction, and whether the worker can correct a wrong quantity before saving.
3. On each target phone verify the matching Tamil and Hindi playback voices. Change the reply language during a pending update, then confirm or discard. Test a phone without the selected voice and confirm the visible reply still works.
4. Add other languages only after collecting representative phrases, adding catalog aliases and reply templates, and passing the same checks. The current offline parser covers a limited vocabulary and date patterns.
5. On one phone, create two speaker profiles with different reply languages. Confirm three usable recordings in one mode, then try one language switch and three matching switches. Verify the initial learning, the later suggestion, profile isolation after reload, and that a confirmation or corrected transcript never counts as a sample.

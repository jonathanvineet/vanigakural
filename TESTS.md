# TESTS: manual voice test matrix

Run on a real phone (Chrome Android, ~390px) through Wispr Flow. Record **actual** results, including misses. No result is filled in until it has been run.

| # | Phrase (spoken) | Lang hint | Room | Expected extraction | Wispr text | Pass/Fail |
|---|---|---|---|---|---|---|
| 1 | Two hundred M6 rivets received from Kumar Traders | en | quiet | stock_received, m6_rivet, 200 | | |
| 2 | Kumar Traders sheets 3 days late | en | quiet | supplier_delay, kumar_traders, delay 3 | | |
| 3 | only 150 arrived, 50 missing | en | noisy | stock_shortage, 50 | | |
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
| No WISPR_API_KEY | Falls back to browser STT, notice shown, chip "Browser fallback" | |
| Wispr 401 | One token refresh + retry | |
| Offline | Local extractor, input kept, retry button | |
| Mic denied | Type-instead box | |
| Confidence < 0.6 | "I didn't catch that…" + editable transcript | |

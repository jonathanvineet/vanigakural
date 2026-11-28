# DEMO SCRIPT

## Live pitch

1. Show the normal production plan for Ambattur Components. The problem starts when a late delivery quietly exhausts the stock on hand.
2. Log “Aluminium sheets will arrive three days late” as Owner. Use Wispr Flow after the live setup passes the phone test. Use typed input or the offline playback during a key-free review.
3. Point out the 180-sheet shortfall, the two affected orders, and the four-day warning. Compare how Options A and B change the finish dates.
4. Approve Option A and open Activity to show the logged decision. The approver would still phone the unverified supplier before ordering.

## Offline playback

Select **Run offline demo**. The dashboard advances automatically, with a longer pause on the at-risk state. Use **Stop demo** to interrupt playback or **Reset demo data** under Activity to return to the seed.

| Step | Outcome |
|---|---|
| 1–2 | Warehouse reports 200 M6 rivets from Kumar Traders and confirms the readback. |
| 3 | Owner reports a three-day aluminium delay. The dashboard shows 180 sheets short, both orders at risk, and four days until production impact. |
| 4 | Owner reviews the alternative purchase and rescheduling options. |
| 5 | Owner approves Option A. Both orders return to on track, and Activity records the decision. |

## Fallback plan
- Wifi down: Run demo is fully offline (scripted, local extractor, local engine).
- Mic fails: "type instead" box, or Run demo.
- Wispr key missing: use browser speech where supported. After a failed Wispr transcription, retry the recording, try browser speech, or type.
- Last resort: the backup demo video (M5).

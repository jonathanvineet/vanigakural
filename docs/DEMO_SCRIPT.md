# DEMO SCRIPT

## Live pitch

1. Show the normal casting plan for Harbour Precast Works, including wall panels and deck slabs for two projects.
2. Log “Bay Cement Supply cement will arrive three days late” as Owner. Use Wispr Flow after the live setup passes the phone test. Use typed input or offline playback during a key-free review.
3. Point out the 5,040 kg cement shortfall, both affected orders, and the four-day warning. Compare how Options A and B change the finish dates.
4. Approve Option A and open Activity to show the logged decision. The approver would still phone the unverified supplier before ordering.

## Offline playback

On the production desk (`/desk`), select **Run offline demo**. The dashboard advances automatically, with a longer pause on the at-risk state. Use **Stop demo** to interrupt playback or **Reset demo data** under Activity to return to the seed.

| Step | Outcome |
|---|---|
| 1–2 | Warehouse receives 400 kg of rebar from Span Steel Trading. After confirmation, PO-703 has 500 kg remaining. |
| 3 | Owner reports a three-day cement delay. The dashboard shows 5,040 kg short, both orders at risk, and four days until production impact. |
| 4 | Owner reviews the alternative purchase and rescheduling options. |
| 5 | Owner approves Option A. Both orders return to on track, and Activity records the decision. |

## Fallback plan
- Wifi down: Run demo is fully offline (scripted, local extractor, local engine).
- Mic fails: "type instead" box, or Run demo.
- Wispr key missing: use browser speech where supported. After a failed Wispr transcription, retry the recording, try browser speech, or type.
- Last resort: the backup demo video (M5).

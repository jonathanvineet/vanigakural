# Controller dashboard and field phone plan

Vanigakural should give controllers one place to oversee the production plan and give people on site one place to report what happened. Both interfaces should use the same workspace and activity history. The proposal assumes the controller is the factory owner or designated planner, and the first pilot uses one factory.

## Responsibilities

| Job | Controller dashboard | Field phone |
| --- | --- | --- |
| See orders, materials, supplier ETAs, and risk | Full workspace view, with the warning lead time and affected orders | A short acknowledgment and next step after each update |
| Log receipts, shortages, and usage | Can enter or correct an update with an audit record | Warehouse reports receipts and shortages. Production reports usage and can flag unexpected issues for review. |
| Report a supplier delay or ambiguous issue | Reviews the report and decides whether to apply it | Speaks the report and receives a confirmation that it was sent for review |
| Review recovery options and approve changes | Compares assumptions and projected finish dates, then approves or rejects | No approval controls |
| Use the activity log | Search, filter, and export workspace history. Show the original transcript, corrections, actor, input source, outcome, and timestamps. | Show the status of the current update and any items still waiting to sync |
| Set up a factory | Handles schema onboarding, workspace setup, and device enrollment | Joins an assigned factory once, then opens directly to recording |

Keep the existing warehouse, production, and owner permissions for applying events. Give either field role a separate way to send an issue to the controller without changing inventory or a supplier ETA. A field report and an approved plan change should be distinct records linked in Activity.

## Field phone flow

1. **Join once.** The controller issues a short-lived, single-use enrollment link for a named employee or a shared device assigned to a work area and role. Open that link on the phone. Keep speaker-language preferences separate from account and role permissions.
2. **Open and speak.** The home screen shows the assigned factory, connection status, and one large **Tap to talk** control. Tap again to finish. Reuse language detection, speaker preferences, and spoken replies.
3. **Confirm only when needed.** Read back the affected material, quantity, and unit before saving a stock change. Accept spoken yes, no, or a correction, with visible buttons when the floor is noisy. Ask a focused follow-up if the entry would otherwise be ambiguous.
4. **Show what happened.** Use distinct outcomes for **Saved**, **Sent for review**, and **Waiting to sync**. If the microphone, speech provider, or connection is unavailable, offer a compact typed fallback. Keep the normal path voice-first and place settings behind a secondary control.

## Controller flow

Open the existing desktop dashboard at `/`. Put **Needs review** near the production outlook, followed by recovery options, orders, materials, and supplier deliveries. Give **Activity** a dedicated view with filters for date, work area or actor, update type, and outcome. Preserve the existing demo and mock onboarding. Let controllers resolve an incoming issue, correct invalid details with a reason, and open the originating report from the changed order or decision.

## Implementation order

1. **Separate the screens.** Extract the recording and confirmation flow from `CommandCentre.tsx` so the new `/field` page can reuse it without the desktop dashboard. Keep the controller focused on the plan, review inbox, and activity. Keep both views responsive, with the field view designed for one-handed use.
2. **Add shared workspace storage and access control.** The existing repository writes to browser `localStorage`, so a phone update currently cannot reach a desktop controller. Use a server-owned, persisted database, such as SQLite on a Docker volume for the single-instance pilot. Add server-side sessions and enforce workspace membership and roles on every read and write. Keep demo data separate from enrolled workspaces. Preserve the existing local demo path.
3. **Connect the field and controller.** Submit a confirmed structured update or issue report with a client-generated ID. Validate it on the server, record the actor and original input, apply permitted changes, and return a receipt. Write the event and resulting state together so a retry cannot double-count stock. Reuse the existing risk and recovery engine. Refresh the controller inbox and risk summary with polling in the first release.
4. **Install the field PWA.** Give the field route its own install entry point and manifest identity so the home-screen icon opens the recorder. Keep the same HTTPS origin. Update the service worker to prepare the public field shell and assets, and keep workspace APIs out of its cache. Persist supported offline drafts and confirmed typed updates in a phone outbox. Retry on reconnect or foreground launch, deduplicate on the server, and make any failed or stale submission reviewable. Defer offline voice transcription until it has been tested on target phones.
5. **Verify on two devices.** Enroll a field phone, log a receipt, confirm it, and check that the controller sees it once. Report the known cement delay from the phone, review and apply it on the desktop, then verify the warning, recovery options, and audit trail. Test mic denial, noisy or ambiguous input, Tamil and Hindi readback, offline reload, reconnect and retry, enrollment revocation, and rejected attempts to access another workspace or approve from a field session. Run the key-free Docker demo as a separate judge check.

For the hackathon, the smallest convincing result is one shared factory, one enrolled phone, a receipt that appears on the dashboard, and a supplier issue that goes through controller review and recovery. A live ERP feed can be added after this workflow works end to end.

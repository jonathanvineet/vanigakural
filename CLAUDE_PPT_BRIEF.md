# SUPPLYGUARD hackathon presentation brief

Paste this entire file into Claude. If you can, attach three real product screenshots showing the dashboard before the delay, the at-risk state with recovery options, and Activity after approval. A phone screenshot from the installed app can replace the first screenshot.

## Task for Claude

Create an editable 16:9 PowerPoint deck for a 4–5 minute hackathon pitch. The audience is a mixed panel of product and technical judges. Deliver the `.pptx` and brief speaker notes for each slide. If you cannot generate PowerPoint files, provide slide-by-slide copy, layouts, visual instructions, and speaker notes ready to paste into PowerPoint.

### Product and audience

**SUPPLYGUARD** is a voice-first, mobile-first prototype for small Indian manufacturers. It helps owners and production teams see which customer orders a supplier delay could put at risk, how much material will be missing, and what each recovery option would do to the plan.

Built for **India Runs on Voice**, Scaler × Wispr Flow, Track 04: Livelihoods and small business. The demo takes place at **Harbour Precast Works**, a fictional precast yard. The factory, orders, suppliers, prices, and outcomes are illustrative demo data.

### Suggested eight-slide story

| Slide | Message and content | Visual |
| --- | --- | --- |
| 1. A three-day delay can put two orders at risk | Introduce SUPPLYGUARD and its promise: give a factory owner time to act on a supplier slip. | Real dashboard or installed PWA screenshot with one short headline. |
| 2. The floor knows before the schedule does | A supplier calls, a warehouse worker gets a partial delivery, or material usage changes. The update has to reach the people planning the line. Present this as a problem hypothesis for a pilot. | A simple flow from supplier call to warehouse to production plan. |
| 3. From one sentence to a decision | Speak or type → parse a structured update → confirm inventory changes when required → simulate the schedule → show a warning and recovery choices → log the owner’s decision. | One left-to-right sequence. Call out where Wispr Flow and the scheduling engine each act. |
| 4. What happens when cement arrives late | As Owner, enter “Bay Cement Supply cement will arrive three days late.” The demo flags **5,040 kg of OPC cement short**, **ORD-241 and ORD-242 at risk**, and **four days until projected production impact**. The four days come from the seeded simulation. | Capture the real at-risk view. Add an unobtrusive “Illustrative demo data” label. |
| 5. Compare two recovery choices | **A** simulates buying extra cement from an alternate supplier and shows both orders on track. **B** protects the earlier-due order by deferring the other one. An owner can approve a choice, which applies the simulated plan and logs the decision. | Two columns comparing order outcomes and assumptions. Mention that the alternate supplier is unverified. |
| 6. Built for a shared phone | Explain auto input language hints and browser-local speaker profiles, support for Indian English, Tamil, and Hindi, and spoken replies through compatible device voices. The home-screen PWA supports typed updates, the risk engine, and the scripted demo offline after the first online setup. | Phone screenshot and one clear distinction between online voice/ERP and the offline workflow. |
| 7. How the prototype works | Wispr Flow is the online transcription path when configured. Local rules extract supported updates. A deterministic day-by-day engine consumes scheduled stock and expected receipts, prioritizes earlier due dates, and recalculates projections for each recovery option. | A compact diagram with separate stages for transcription, extraction, scheduling, and approval. |
| 8. Validate it with one factory | Propose a pilot with one factory, line, and material. Replay ordinary weeks and disruptions using only the information available at the time. Measure warning lead time, missed disruptions, false alarms, projected finish-date error, and whether approved actions were feasible and improved outcomes. | Three pilot stages: collect time-stamped data, replay, compare with actual results. Close with an ask for a pilot partner. |

### Accuracy rules

- Separate the prototype, demo outcomes, and pilot goals. Historical forecast accuracy and real recovery outcomes have yet to be validated. Avoid invented accuracy claims, customer quotes, cost savings, and traction.
- The scheduling and recovery engine uses deterministic rules and scenario simulation. There is no fine-tuned forecasting model. Wispr Flow transcribes audio when configured. Live speech results and language accuracy depend on the provider and device.
- Dashboard approvals simulate a plan change and log it. They do not purchase stock or message suppliers.
- Schema onboarding reads SQL table definitions or a JSON schema, previews recognizable fields, and generates a fictional workspace. The optional read-only ERP endpoint fetches normalized orders from a configured adapter. A production ERP, live dashboard feed, and vendor-specific integration remain future work.
- The key-free judge build runs with `docker compose up --build`. Use typed input or **Run offline demo** as the pitch fallback.

### Design and delivery

Use the product’s editorial identity: charcoal and warm white, a restrained amber for risk, a serif headline, and a readable sans serif for labels. Prefer real UI captures and clear diagrams. Use the flower background sparingly as atmosphere and the factory image for production context. Leave labeled placeholders for missing screenshots rather than inventing screens. Keep one takeaway per slide, use readable type, and include a 45–60 second live-demo cue in the notes for slides 4–5.

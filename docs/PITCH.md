# PITCH (skeleton)

**Problem.** Small component makers find out about supplier slips when the line stops. _To be validated in owner interviews._

**Who is affected.** Owners, floor and warehouse staff, production managers at small Indian component factories.

**Why voice.** Staff are on the floor, hands busy, and speak in mixed Tamil/Hindi/English. Typing into an ERP doesn't happen. _To be validated in owner interviews._

**Why Wispr Flow.** Code-switched speech, a custom dictionary (`dictionary_context`) for material, supplier and order names, and cleaned text the extractor can trust. _Cite only results measured in TESTS.md._

**How it works.** Speak → Wispr Flow transcript → structured event → confirm → deterministic risk engine → spoken warning + recovery options → owner approves.

**What changes.** Owners: warned days earlier, with options. Staff: one sentence instead of a register. Suppliers: nothing yet (no integration).

**Pilot success measures.** Late-delivery rate of at-risk orders vs the factory's own baseline. Share of delays flagged ≥ 48h before impact. Voice-logging retention after month one. Whether owners pay or renew.

**Main risk.** It becomes a recording tool, not a decision tool. Start narrow and prove the warnings are right.

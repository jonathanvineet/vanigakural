"use client";
// P1 dev harness for the M1 vertical slice (typed → extract → confirm → save → dashboard).
// Not the product UI: P2 builds that in src/ui against the same hooks.
import { useEffect, useState } from "react";
import { useAppStore, useVoiceSession } from "@/voice/useVoiceSession";
import { ROLES } from "@/contracts";

export default function DevPage() {
  const v = useVoiceSession();
  const app = useAppStore();
  const [text, setText] = useState("");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const risk = app.selectors.getRiskSummary();
  const options = app.selectors.getRecoveryOptions();
  const mats = app.selectors.getMaterials();

  if (!mounted) return null; // state lives in localStorage; avoid hydration mismatch
  const send = () => { if (text.trim()) { v.typeInstead(text.trim()); setText(""); } };

  return (
    <main className="mx-auto flex max-w-[430px] flex-col gap-3 p-4 text-sm">
      <h1 className="text-lg font-bold">Vanigakural · dev harness (M1)</h1>

      <div className="flex gap-2">
        {ROLES.map((r) => (
          <button key={r} onClick={() => v.setRole(r)} className={`rounded px-2 py-1 ${v.role === r ? "bg-black text-white" : "border"}`}>{r}</button>
        ))}
        <button onClick={app.resetDemo} className="ml-auto rounded border px-2 py-1">Reset demo data</button>
      </div>

      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="e.g. 200 rivets received from Kumar Traders" className="flex-1 rounded border px-2 py-2" aria-label="Type an update" />
        <button onClick={send} className="rounded bg-blue-600 px-3 text-white">Send</button>
      </div>

      <div className="rounded border p-2" data-testid="session">
        <div>State: <b>{v.state}</b>{v.awaiting ? ` · awaiting ${v.awaiting}` : ""}</div>
        {v.transcript && <div>Heard ({v.transcript.engine === "typed" ? "Typed" : v.transcript.engine}): “{v.transcript.raw_text}”</div>}
        {v.reply && <div className="mt-1 font-medium" data-testid="reply">{v.reply}</div>}
        {v.notice && <div className="text-amber-700">{v.notice}</div>}
        {v.state === "CONFIRMING" && (
          <div className="mt-2 flex gap-2">
            <button onClick={v.confirm} className="rounded bg-green-600 px-3 py-1 text-white">Yes, save</button>
            <button onClick={v.reject} className="rounded bg-gray-300 px-3 py-1">No</button>
          </div>
        )}
        {v.error?.retryable && v.unsentInput && <button onClick={v.retry} className="mt-2 rounded border px-2 py-1">Retry “{v.unsentInput}”</button>}
      </div>

      <section className="rounded border p-2">
        <h2 className="font-semibold">Stock</h2>
        {mats.map((m) => <div key={m.id}>{m.name}: {m.on_hand}</div>)}
        {risk.materials.filter((m) => m.shortfall > 0).map((m) => <div key={m.material_id} className="text-red-600">Shortfall {m.material_id}: {m.shortfall}</div>)}
        {risk.warning_lead_days != null && <div>Line stalls {risk.first_impact_date} ({risk.warning_lead_days} days from today)</div>}
      </section>

      {risk.orders.map((o) => (
        <div key={o.order_id} className={`rounded border-2 p-2 ${o.status === "at_risk" ? "border-red-500" : "border-green-600"}`}>
          <b>{o.order_id}</b> due {o.due_date} → finish {o.projected_finish ?? "?"} · {o.status}
          <div>{o.reason}</div>
        </div>
      ))}

      {options.length > 0 && (
        <section className="rounded border p-2">
          <div className="flex items-center"><h2 className="font-semibold">Recovery options</h2>
            <button onClick={app.readOptions} className="ml-auto rounded border px-2">Read</button></div>
          {options.map((o) => (
            <div key={o.id} className="mt-2 border-t pt-2">
              <b>{o.id}. {o.title}</b>{o.unverified_supplier && <span className="ml-1 text-amber-700">(unverified)</span>}
              <ul className="list-disc pl-4">{o.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
              <div>Result: {o.result.orders.map((r) => `${r.order_id} ${r.projected_finish} ${r.status}`).join(" · ")}</div>
              <div className="mt-1 flex gap-2">
                <button onClick={() => app.approveOption(o.id)} className="rounded bg-green-600 px-2 text-white">Approve</button>
                <button onClick={() => app.rejectOption(o.id)} className="rounded bg-gray-300 px-2">Reject</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <details className="rounded border p-2">
        <summary>Event log ({app.selectors.getEventLog().length})</summary>
        <pre className="max-h-64 overflow-auto text-[10px]">{JSON.stringify(app.selectors.getEventLog(), null, 1)}</pre>
      </details>
      <footer className="text-center text-xs text-gray-500">All figures are illustrative demo data.</footer>
    </main>
  );
}

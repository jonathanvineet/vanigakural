"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { PRECAST_FACTORY } from "@/data/precast/seed";
import { shortDate } from "@/engine";
import { workspaceRequest, WorkspaceError } from "@/shared/client";
import { fieldRole, type Actor, type ControllerView, type Entry } from "@/shared/contracts";
import { ThemeSwitch } from "@/ui/ThemeSwitch";

const date = (value: string | null) => value ? shortDate(value) : "Unscheduled";
const stamp = (value: string) => new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
const blankFilters = { query: "", actor: "", outcome: "", type: "", after: "" };

export function SharedController() {
  const [view, setView] = useState<ControllerView | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState("");
  const [filters, setFilters] = useState(blankFilters);
  const [online, setOnline] = useState(true);
  const refreshRequest = useRef(0);

  async function refresh() {
    const request = ++refreshRequest.current;
    try {
      const { view } = await workspaceRequest<{ actor: Actor; view?: ControllerView }>();
      if (request !== refreshRequest.current) return;
      setView(view ?? null); setOnline(true);
    } catch (failure) {
      if (request !== refreshRequest.current) return;
      if (failure instanceof WorkspaceError && failure.status === 401) setView(null);
      else setOnline(false);
    } finally { if (request === refreshRequest.current) setReady(true); }
  }

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  async function run(task: unknown, after?: (response: { code?: string }) => void) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await workspaceRequest<{ code?: string }>(task);
      after?.(response);
      await refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not complete this action.");
      if (failure instanceof WorkspaceError && failure.status === 409) await refresh();
    } finally { setBusy(false); }
  }

  function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run({ task: "invite", name: data.get("device"), role: fieldRole.parse(data.get("role")) }, ({ code }) => {
      if (code) setInvite(new URL(`/field#join=${code}`, location.origin).href);
      form.reset();
    });
  }

  function exportActivity() {
    if (!view) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ entries: view.entries, decisions: view.decisions }, null, 2)],
      { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "supplyguard-workspace-activity.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const reports = view?.entries.filter((entry) => entry.outcome === "review").reverse() ?? [];
  const entries = view?.entries.filter((entry) =>
    (!filters.actor || entry.actor.name.toLowerCase().includes(filters.actor.toLowerCase())) &&
    (!filters.outcome || entry.outcome === filters.outcome) &&
    (!filters.type || entry.event.event_type === filters.type) &&
    (!filters.after || entry.at >= new Date(`${filters.after}T00:00:00+05:30`).toISOString()) &&
    (!filters.query || [entry.raw, entry.edited, entry.resolution?.corrected, entry.resolution?.reason]
      .some((value) => value?.toLowerCase().includes(filters.query.toLowerCase())))).reverse() ?? [];

  return <main className="sg-shell sg-controller">
    <header className="sg-top"><strong className="sg-brand">SupplyGuard Controller</strong>
      <nav className="sg-nav" aria-label="Workspace navigation"><Link href="/desk">Local demo</Link><Link href="/field">Field recorder</Link>
        {view && <><a href="#review">Review</a><a href="#shared-activity">Activity</a></>}
      </nav>
      <ThemeSwitch />
    </header>
    <div className="sg-heading"><div><h1>{view ? PRECAST_FACTORY : "Controller workspace"}</h1>
      <p>{view ? "Shared pilot · Illustrative factory data" : "Review reports from enrolled field phones."}</p>
    </div></div>
    {error && <p className="sg-warning" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!online && <p className="sg-warning" role="status">Workspace unavailable. Showing the last loaded plan.</p>}
    {!ready ? <p role="status">Loading workspace…</p> : !view ? <form className="sg-entry sg-form sg-signin" onSubmit={(event) => {
      event.preventDefault(); void run({ task: "login", key }, () => setKey(""));
    }}>
      <label htmlFor="controller-key">Controller key</label>
      <input id="controller-key" type="password" value={key} required onChange={(event) => setKey(event.target.value)} />
      <button className="sg-primary" disabled={busy || !key}>Sign in</button>
    </form> : <>
      <section className="sg-outlook sg-controller-outlook" aria-labelledby="shared-outlook">
        <div><h2 id="shared-outlook">{view.risk.at_risk_order_ids.length ? `${view.risk.at_risk_order_ids.length} orders at risk` : "Production is on track"}</h2>
          {view.risk.first_impact_date && <p>{view.risk.warning_lead_days} days until projected production impact · {date(view.risk.first_impact_date)}</p>}
          {view.risk.materials.filter((item) => item.shortfall > 0).map((item) => <p key={item.material_id} className="sg-warning">
            {item.shortfall.toLocaleString("en-IN")} {view.state.materials.find((m) => m.id === item.material_id)?.unit} short · {view.state.materials.find((m) => m.id === item.material_id)?.name}</p>)}
        </div>
      </section>
      <section className="sg-section" aria-labelledby="review">
        <h2 id="review">Needs review <span className="sg-count">{reports.length}</span></h2>
        {!reports.length && <p className="sg-empty">No reports waiting for review.</p>}
        <details className="sg-controller-add"><summary>Enter an update manually</summary>
          <form className="sg-form" onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const raw = String(new FormData(form).get("update") ?? "").trim();
            if (raw) void run({ task: "send", actorId: "controller", update: { id: crypto.randomUUID(), raw, edited: null, source: "typed", action: "review", quantity: null } },
              () => form.reset());
          }}>
            <label htmlFor="shared-manual">Update</label>
            <div><input id="shared-manual" name="update" maxLength={1000} required />
              <button disabled={busy || !online}>Add for review</button></div>
          </form>
        </details>
        {reports.map((entry) => <ReviewReport key={entry.id} entry={entry} disabled={busy || !online} onReview={(data) => {
          void run({ task: "review", id: entry.id, ...data }, () => setNotice(data.apply ? "Report applied to the plan." : "Report dismissed."));
        }} />)}
      </section>
      {view.options.length > 0 && <section className="sg-section" aria-labelledby="shared-recovery">
        <h2 id="shared-recovery">Recovery options</h2>
        {view.options.map((option) => <article className="sg-row sg-recovery" key={option.id}>
          <div><h3>{option.id}. {option.title}</h3>
            <p>{option.result.orders.map((order) => `${order.order_id} · ${date(order.projected_finish)} (${order.status === "at_risk" ? "at risk" : "on track"})`).join(" | ")}</p>
            <ul>{option.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div className="sg-actions">
            <button className="sg-primary" disabled={busy || !online} onClick={() => void run({ task: "decide", id: option.id, approve: true, revision: view.revision }, () => setNotice("Recovery approved and logged."))}>Approve {option.id}</button>
            <button disabled={busy || !online} onClick={() => void run({ task: "decide", id: option.id, approve: false, revision: view.revision }, () => setNotice("Recovery rejected and logged."))}>Reject {option.id}</button>
          </div>
        </article>)}
      </section>}
      <div className="sg-ledgers">
        <section><h2>Customer orders</h2>{view.risk.orders.map((order) => {
          const product = view.state.orders.find((item) => item.id === order.order_id);
          return <article className="sg-row" key={order.order_id}><div>
            <h3>{order.order_id} · {product?.product}</h3><p>{product?.project}</p><p>{order.reason}</p></div>
            <div className="sg-order-meta"><strong className={order.status === "at_risk" ? "sg-warning" : ""}>{order.status === "at_risk" ? "At risk" : "On track"}</strong>
              <span>Due {date(order.due_date)}</span><span>Finish {date(order.projected_finish)}</span></div>
          </article>;
        })}</section>
        <section><h2>Material position</h2>{view.risk.materials.map((item) => {
          const material = view.state.materials.find((m) => m.id === item.material_id);
          return <article className="sg-row" key={item.material_id}><div><h3>{material?.name}</h3>
            <p>{item.on_hand.toLocaleString("en-IN")} {material?.unit} on hand · {item.required_open_orders.toLocaleString("en-IN")} needed</p>
            <p>{item.incoming_in_time.toLocaleString("en-IN")} incoming in time · {item.incoming_late.toLocaleString("en-IN")} late</p></div>
            {item.shortfall > 0 && <strong className="sg-warning">{item.shortfall.toLocaleString("en-IN")} {material?.unit} short</strong>}
          </article>;
        })}</section>
      </div>
      <details className="sg-section sg-activity"><summary>Open supplier deliveries</summary>
        {view.state.purchase_orders.filter((item) => item.status === "open").map((item) => <article className="sg-row" key={item.id}>
          <div><h3>{item.id} · {view.state.suppliers.find((supplier) => supplier.id === item.supplier_id)?.name}</h3>
            <p>{item.quantity.toLocaleString("en-IN")} {view.state.materials.find((material) => material.id === item.material_id)?.unit} · {view.state.materials.find((material) => material.id === item.material_id)?.name}</p></div>
          <div className="sg-order-meta"><span>Promised {date(item.due_date)}</span><strong>Expected {date(item.expected_date)}</strong></div>
        </article>)}
      </details>
      <details className="sg-section sg-activity"><summary>Enroll and manage field phones</summary>
        <form className="sg-form sg-controller-form" onSubmit={enroll}>
          <label>Device or staff name<input name="device" required maxLength={60} /></label>
          <label>Role<select name="role"><option value="staff">Warehouse</option><option value="production">Production</option></select></label>
          <button className="sg-primary" disabled={busy || !online}>Create enrollment link</button>
        </form>
        {invite && <div className="sg-form"><label htmlFor="invite-link">Single-use enrollment link · expires in 15 minutes</label>
          <div><input id="invite-link" readOnly value={invite} /><button onClick={() => {
            void navigator.clipboard.writeText(invite).then(() => setNotice("Enrollment link copied."), () => setNotice("Select and copy the enrollment link."));
          }}>Copy</button></div></div>}
        {view.devices.map((device) => <p className="sg-row" key={device.id}>{device.name} · {device.role === "staff" ? "Warehouse" : "Production"}
          <button disabled={busy || !online} onClick={() => void run({ task: "revoke", id: device.id }, () => setNotice("Device access revoked."))}>Revoke access</button></p>)}
      </details>
      <section className="sg-section" aria-labelledby="shared-activity">
        <h2 id="shared-activity">Activity</h2>
        <div className="sg-controller-form sg-form">
          <label>Transcript<input value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} /></label>
          <label>Actor<input value={filters.actor} onChange={(e) => setFilters({ ...filters, actor: e.target.value })} /></label>
          <label>From date<input type="date" value={filters.after} onChange={(e) => setFilters({ ...filters, after: e.target.value })} /></label>
          <label>Outcome<select value={filters.outcome} onChange={(e) => setFilters({ ...filters, outcome: e.target.value })}>
            <option value="">All outcomes</option>{["saved", "review", "discarded", "applied", "dismissed"].map((value) => <option key={value}>{value}</option>)}
          </select></label>
          <label>Update type<select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
            <option value="">All types</option>{["stock_received", "stock_shortage", "material_used", "supplier_delay", "unknown"].map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select></label>
          <button onClick={exportActivity}>Export full log</button>
        </div>
        {entries.map((entry) => <article className="sg-log" id={`entry-${entry.id}`} key={entry.id}>
          <strong>{entry.actor.name} · {entry.outcome}</strong><p>{entry.raw}</p>
          {entry.edited && <p>Edited · {entry.edited}</p>}
          {entry.quantity != null && <p>Confirmed quantity · {entry.quantity}</p>}
          {entry.resolution && <p>Resolved by {entry.resolution.by} · {stamp(entry.resolution.at)} · {entry.resolution.reason}
            {entry.resolution.corrected && ` · Corrected to “${entry.resolution.corrected}”`}</p>}
          <small>{entry.source} · {entry.event.event_type.replaceAll("_", " ")} · {stamp(entry.at)} IST</small>
        </article>)}
        {!entries.length && <p className="sg-empty">No matching updates.</p>}
        {view.decisions.length > 0 && <details open className="sg-section sg-activity"><summary>Recovery decisions</summary>
          {view.decisions.slice().reverse().map((decision) => <p className="sg-log" key={decision.id}>
            {decision.text} · {decision.outcome} · {decision.by} · {stamp(decision.at)} IST
            {decision.reportId && <a className="sg-audit-link" href={`#entry-${decision.reportId}`} onClick={() => setFilters(blankFilters)}> View originating report</a>}
          </p>)}
        </details>}
      </section>
    </>}
  </main>;
}

function ReviewReport({ entry, disabled, onReview }: {
  entry: Entry; disabled: boolean; onReview: (data: { corrected: string | null; reason: string; apply: boolean }) => void;
}) {
  return <article className="sg-row sg-report">
    <div><h3>{entry.actor.name}</h3><p>{entry.edited ?? entry.raw}</p><p>{stamp(entry.at)} IST</p></div>
    <form className="sg-controller-form sg-form" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      const corrected = String(data.get("corrected") ?? "").trim();
      onReview({ corrected: corrected || null, reason: String(data.get("reason") ?? "").trim(), apply: submitter?.getAttribute("value") === "apply" });
    }}>
      <label>Corrected update<input name="corrected" maxLength={1000} placeholder="Optional" /></label>
      <label>Review note<input name="reason" required maxLength={1000} /></label>
      <div className="sg-actions"><button className="sg-primary" value="apply" disabled={disabled}>Apply to plan</button>
        <button value="dismiss" disabled={disabled}>Dismiss</button></div>
    </form>
  </article>;
}

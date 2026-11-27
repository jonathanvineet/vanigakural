// M0 placeholder. P2 replaces this with the real dashboard built against src/mocks.
import { createMockSelectors } from "@/mocks/selectors";

export default function Home() {
  const risk = createMockSelectors("after_delay").getRiskSummary();
  return (
    <main className="mx-auto flex min-h-screen max-w-[430px] flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">SUPPLYGUARD</h1>
      <p className="text-sm text-gray-500">M0 scaffold. Showing mock engine output.</p>
      {risk.orders.map((o) => (
        <div key={o.order_id} className={`rounded-lg border p-3 ${o.status === "at_risk" ? "border-red-500" : "border-green-600"}`}>
          <div className="font-semibold">{o.order_id} · due {o.due_date}</div>
          <div className="text-sm">{o.status === "at_risk" ? `At risk, ${o.late_by_days}d late` : "On track"}: {o.reason}</div>
          <div className="mt-1 text-xs text-gray-500">Illustrative demo data (mock)</div>
        </div>
      ))}
      <footer className="mt-auto text-center text-xs text-gray-500">All figures are illustrative demo data.</footer>
    </main>
  );
}

// Readback text for confirmation. Numbers as words. ≤ ~35 words.
import type { ExtractedEvent, FactoryState } from "@/contracts";
import { numberToWords } from "./numbers";
import { spokenDate } from "@/engine/dates";

const MAT_SPOKEN: Record<string, string> = { aluminium_sheet: "aluminium sheets", m6_rivet: "M6 rivets" };

export function readback(e: ExtractedEvent, state: FactoryState, today: string, includeStock = true): string {
  const mat = e.material ? state.materials.find((m) => m.id === e.material) : undefined;
  const sup = e.supplier ? state.suppliers.find((s) => s.id === e.supplier) : undefined;
  const q = e.quantity != null ? numberToWords(e.quantity) : "some";
  const matName = (e.material && MAT_SPOKEN[e.material]) ?? (mat?.unit === "kg" ? `kilograms of ${mat.name}` : mat?.name) ?? "material";
  const from = sup ? ` from ${sup.name}` : "";
  const check = [
    e.needs_clarification.includes("supplier") && sup ? `Did you mean ${sup.name}?` : "",
    e.needs_clarification.includes("material") && mat ? `Did you mean ${mat.name.toLowerCase()}?` : "",
  ].filter(Boolean).join(" ");
  const pre = check ? `${check} ` : "";
  const future = e.date && e.date > today;

  switch (e.event_type) {
    case "stock_received":
      if (future) return `${pre}${cap(q)} ${matName} expected${from} on ${spokenDate(e.date!)}. Should I save this?`;
      return `${pre}${cap(q)} ${matName} received${from}.${includeStock ? ` Stock will be ${numberToWords((mat?.on_hand ?? 0) + (e.quantity ?? 0))}${mat?.unit === "kg" ? " kilograms" : ""}.` : ""} Should I save this?`;
    case "stock_shortage":
      return `${pre}${cap(q)} ${matName} short${from}. Should I save this?`;
    case "material_used":
      return `${pre}${cap(q)} ${matName} used.${includeStock ? ` Stock will be ${numberToWords(Math.max(0, (mat?.on_hand ?? 0) - (e.quantity ?? 0)))}${mat?.unit === "kg" ? " kilograms" : ""}.` : ""} Should I save this?`;
    default:
      return `${pre}Should I save this?`;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

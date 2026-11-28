// Custom vocabulary. Also sent to Wispr as context.dictionary_context and to the LLM extractor prompt.
import type { MaterialId, OrderId, SupplierId } from "@/contracts";
import type { CatalogEntry } from "./fuzzy";
import { createSeed } from "@/data/seed";

const seed = createSeed();
export const MATERIAL_NAMES = {
  aluminium_sheet: { ta: "அலுமினியத் தகடுகள்", hi: "एल्युमिनियम शीट" },
  m6_rivet: { ta: "எம்6 ரிவெட்டுகள்", hi: "एम6 रिवेट" },
} as const;
export const SUPPLIER_NAMES = {
  kumar_traders: { ta: "குமார் டிரேடர்ஸ்", hi: "कुमार ट्रेडर्स" },
  chennai_metal_mart: { ta: "சென்னை மெட்டல் மார்ட்", hi: "चेन्नई मेटल मार्ट" },
} as const;
const materialAliases = {
  aluminium_sheet: ["அலுமினியம்", "அலுமினிய தகடுகள்", "அலுமினியம் ஷீட்", "தகடுகள்", "एल्यूमिनियम", "एल्युमिनियम", "अलुमिनियम", "शीट", "चादरें"],
  m6_rivet: ["எம் 6 ரிவெட்டுகள்", "ரிவெட்டுகள்", "ரிவெட்", "एम 6 रिवेट", "रिवेट", "रिवेट्स"],
};
export const MATERIAL_CATALOG: CatalogEntry<MaterialId>[] = seed.materials.map((m) => ({
  id: m.id, names: [m.name, ...m.aliases, ...Object.values(MATERIAL_NAMES[m.id]), ...materialAliases[m.id]],
}));
export const SUPPLIER_CATALOG: CatalogEntry<SupplierId>[] = seed.suppliers.map((s) => ({
  id: s.id, names: [s.name, ...s.aliases, ...Object.values(SUPPLIER_NAMES[s.id])],
}));
export const ORDER_CATALOG: OrderId[] = seed.orders.map((o) => o.id);

export const DICTIONARY_CONTEXT: string[] = [
  ...MATERIAL_CATALOG.flatMap((entry) => entry.names),
  ...SUPPLIER_CATALOG.flatMap((entry) => entry.names),
  ...ORDER_CATALOG,
  "ORD 104", "ORD 107",
];

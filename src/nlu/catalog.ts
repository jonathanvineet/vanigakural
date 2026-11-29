// Custom vocabulary. Also sent to Wispr as context.dictionary_context and to the LLM extractor prompt.
import type { FactoryState, MaterialId, OrderId, SupplierId } from "@/contracts";
import type { CatalogEntry } from "./fuzzy";
import { createSeed } from "@/data/seed";
import { createPrecastSeed } from "@/data/precast/seed";

const seed = createSeed();
const precast = createPrecastSeed();
export const MATERIAL_NAMES: Partial<Record<MaterialId, { ta: string; hi: string }>> = {
  aluminium_sheet: { ta: "அலுமினியத் தகடுகள்", hi: "एल्युमिनियम शीट" },
  m6_rivet: { ta: "எம்6 ரிவெட்டுகள்", hi: "एम6 रिवेट" },
  cement: { ta: "சிமெண்ட்", hi: "सीमेंट" },
  manufactured_sand: { ta: "எம் சாண்ட்", hi: "एम सैंड" },
  coarse_aggregate: { ta: "ஜல்லி", hi: "गिट्टी" },
  rebar: { ta: "இரும்புக் கம்பி", hi: "सरिया" },
  mock_steel_coil: { ta: "எஃகு சுருள்", hi: "स्टील कॉइल" },
  mock_fastener: { ta: "போல்டுகள்", hi: "फास्टनर" },
} as const;
export const SUPPLIER_NAMES: Partial<Record<SupplierId, { ta: string; hi: string }>> = {
  kumar_traders: { ta: "குமார் டிரேடர்ஸ்", hi: "कुमार ट्रेडर्स" },
  chennai_metal_mart: { ta: "சென்னை மெட்டல் மார்ட்", hi: "चेन्नई मेटल मार्ट" },
  bay_cement: { ta: "பே சிமெண்ட் சப்ளை", hi: "बे सीमेंट सप्लाई" },
  delta_build: { ta: "டெல்டா பில்ட் மெட்டீரியல்ஸ்", hi: "डेल्टा बिल्ड मटेरियल्स" },
  ridge_aggregates: { ta: "ரிட்ஜ் அக்ரிகேட்ஸ்", hi: "रिज एग्रीगेट्स" },
  span_steel: { ta: "ஸ்பான் ஸ்டீல் டிரேடிங்", hi: "स्पैन स्टील ट्रेडिंग" },
} as const;
const materialAliases: Partial<Record<MaterialId, string[]>> = {
  aluminium_sheet: ["அலுமினியம்", "அலுமினிய தகடுகள்", "அலுமினியம் ஷீட்", "தகடுகள்", "एल्यूमिनियम", "एल्युमिनियम", "अलुमिनियम", "शीट", "चादरें"],
  m6_rivet: ["எம் 6 ரிவெட்டுகள்", "ரிவெட்டுகள்", "ரிவெட்", "एम 6 रिवेट", "रिवेट", "रिवेट्स"],
};
const materialCatalog = (materials: FactoryState["materials"]): CatalogEntry<MaterialId>[] => materials.map((m) => ({
  id: m.id, names: [m.name, ...m.aliases, ...Object.values(MATERIAL_NAMES[m.id] ?? {}), ...(materialAliases[m.id] ?? [])],
}));
export const MATERIAL_CATALOG = materialCatalog([...seed.materials, ...precast.materials]);
export const MATERIAL_UNITS = new Map([...seed.materials, ...precast.materials].map((m) => [m.id, m.unit]));
const supplierCatalog = (suppliers: FactoryState["suppliers"]): CatalogEntry<SupplierId>[] => suppliers.map((s) => ({
  id: s.id, names: [s.name, ...s.aliases, ...Object.values(SUPPLIER_NAMES[s.id] ?? {})],
}));
export const SUPPLIER_CATALOG = supplierCatalog([...seed.suppliers, ...precast.suppliers]);
export const ORDER_CATALOG: OrderId[] = [...seed.orders, ...precast.orders].map((o) => o.id);

export function factoryCatalog(state: FactoryState) {
  return {
    materials: materialCatalog(state.materials),
    suppliers: supplierCatalog(state.suppliers),
    orders: state.orders.map((order) => order.id),
    units: new Map(state.materials.map((material) => [material.id, material.unit])),
  };
}

export function factoryDictionary(state: FactoryState) {
  const catalog = factoryCatalog(state);
  return [...new Set([...catalog.materials, ...catalog.suppliers].flatMap((entry) => entry.names)
    .concat(catalog.orders, catalog.orders.map((id) => id.replace("-", " "))))];
}

export const DICTIONARY_CONTEXT: string[] = [
  ...MATERIAL_CATALOG.flatMap((entry) => entry.names),
  ...SUPPLIER_CATALOG.flatMap((entry) => entry.names),
  ...ORDER_CATALOG,
  "ORD 104", "ORD 107",
];

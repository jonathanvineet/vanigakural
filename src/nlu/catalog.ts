// Custom vocabulary. Also sent to Wispr as context.dictionary_context and to the LLM extractor prompt.
import type { MaterialId, OrderId, SupplierId } from "@/contracts";
import type { CatalogEntry } from "./fuzzy";
import { createSeed } from "@/data/seed";

const seed = createSeed();
export const MATERIAL_CATALOG: CatalogEntry<MaterialId>[] = seed.materials.map((m) => ({ id: m.id, names: [m.name, ...m.aliases] }));
export const SUPPLIER_CATALOG: CatalogEntry<SupplierId>[] = seed.suppliers.map((s) => ({ id: s.id, names: [s.name, ...s.aliases] }));
export const ORDER_CATALOG: OrderId[] = seed.orders.map((o) => o.id);

export const DICTIONARY_CONTEXT: string[] = [
  ...seed.materials.flatMap((m) => [m.name, ...m.aliases]),
  ...seed.suppliers.map((s) => s.name),
  ...ORDER_CATALOG,
  "ORD 104", "ORD 107",
];

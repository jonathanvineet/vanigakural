import { z } from "zod";
import type { FactoryState, Material } from "@/contracts";
import { createPrecastSeed, PRECAST_FACTORY } from "@/data/precast/seed";
import { normalizedName, type Table } from "./schema";

export const blueprintSchema = z.object({
  kind: z.enum(["precast", "manufacturing"]),
  purchasing: z.boolean(),
  recipe: z.boolean(),
  production: z.boolean(),
});
export type Blueprint = z.infer<typeof blueprintSchema>;

export const workspaceSchema = z.object({
  id: z.string().regex(/^workspace-[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(60),
  blueprint: blueprintSchema,
});
export type Workspace = z.infer<typeof workspaceSchema>;
export const DEFAULT_WORKSPACE = { id: "demo", name: PRECAST_FACTORY } as const;

const specifications = [
  { key: "orders", label: "Customer orders", names: ["order", "orders", "salesorder", "salesorders", "customerorders", "orderheader", "workorders"],
    fields: [["orderid", "salesorderid", "workorderid", "id", "orderno", "ordernumber"], ["deliverydate", "duedate", "promiseddate", "requireddate", "daterequired", "requiredby", "promiseddeliverydate", "targetdate"]] },
  { key: "materials", label: "Material catalog", names: ["itemmaster", "materials", "material", "items", "products", "rawmaterials", "materialmaster"],
    fields: [["iditem", "itemid", "materialid", "id", "productid", "sku"], ["itemname", "materialname", "name", "description", "productname", "materialdescription"]] },
  { key: "stock", label: "Stock position", names: ["stockdaily", "openingstock", "inventory", "inventorybalances", "stock", "materialstock", "stocklevels", "inventorysnapshot"],
    fields: [["iditem", "itemid", "materialid", "productid", "sku"], ["closingqty", "closingquantity", "quantity", "qty", "onhand", "stockonhand", "qtyonhand", "onhandqty", "quantityonhand", "stockquantity", "quantityavailable", "availableqty"]] },
  { key: "lines", label: "Order line items", names: ["orderdetails", "orderlines", "salesorderlines", "salesorderitems", "orderitems"],
    fields: [["orderid", "salesorderid"], ["orderquantity", "quantity", "qty"]] },
  { key: "purchases", label: "Supplier deliveries", names: ["purchaseorders", "purchaseorder", "supplierorders", "supplierdeliveries", "inboundshipments"],
    fields: [["supplierid", "vendorid", "supplier", "vendor"], ["expecteddate", "expecteddeliverydate", "deliverydate", "eta", "duedate", "promiseddate"]] },
  { key: "recipe", label: "Material recipes", names: ["mixdesigndetails", "bom", "boms", "billofmaterials", "bomitems", "bomlines", "materialrequirements", "recipeingredients"],
    fields: [["iditem", "itemid", "materialid", "componentid", "componentitemid", "rawmaterialid"], ["quantity", "quantitycum", "quantityperunit", "qtyperunit", "requiredquantity", "materialrequired", "qty"]] },
  { key: "production", label: "Production batches", names: ["prdnorder", "productionorders", "productionorder", "productionbatches", "batches", "productionplan"],
    fields: [["idprdnorder", "productionorderid", "batchid", "id", "productionid"]] },
] as const;

export function inspectSchema(tables: Table[]) {
  const names = new Map(tables.map((table) => [normalizedName(table.name), table]));
  const relations = specifications.map(({ key, label, names: aliases, fields }) => {
    const table = aliases.map((alias) => names.get(alias)).find((candidate) => {
      if (!candidate) return false;
      const columns = new Set(candidate.columns.map(normalizedName));
      return fields.every((alternatives) => alternatives.some((column) => columns.has(column)));
    });
    return { key, label, table: table?.name };
  });
  const found = (key: string) => Boolean(relations.find((relation) => relation.key === key)?.table);
  const missing = relations.slice(0, 3).filter((relation) => !relation.table).map((relation) => relation.label);
  const columnsOfOrder = names.get("order")?.columns.map(normalizedName) ?? [];
  const sharedPurchaseTable = columnsOfOrder.includes("vendorid") && columnsOfOrder.includes("ordertype") && found("lines");
  const isPrecast = ["factorymaster", "baymaster", "projectmaster", "elementdata", "elementdwg", "dwgmaterialdata", "prdnorderbreakup",
    "plan", "plandetails", "mixdesign", "mixdesigndetails"].every((table) => names.has(table)) &&
    found("recipe") && found("production") && sharedPurchaseTable;
  if (sharedPurchaseTable) {
    const purchases = relations.find((relation) => relation.key === "purchases")!;
    purchases.table ??= names.get("order")!.name;
  }
  const blueprint: Blueprint | null = missing.length ? null : {
    kind: isPrecast ? "precast" : "manufacturing",
    purchasing: found("purchases"),
    recipe: found("recipe"),
    production: found("production"),
  };
  return { tableCount: tables.length, relations, missing, blueprint };
}

export function createWorkspaceSeed(blueprint: Blueprint): FactoryState {
  if (blueprint.kind === "precast") return createPrecastSeed();
  const materials: Material[] = [
    { id: "mock_steel_coil", name: "Steel coil", aliases: ["steel coil", "coil"], unit: "kg", on_hand: 320 },
    { id: "mock_fastener", name: "Fasteners", aliases: ["fastener", "fasteners", "mounting bolts"], unit: "units", on_hand: 480 },
  ];
  return {
    materials,
    orders: [
      { id: "ORD-301", product: "Formed mounting plates", quantity: 80, due_date: "2026-12-05", material_id: "mock_steel_coil",
        material_required: 400, production_days: 3, ...(blueprint.recipe && { components: [{ material_id: "mock_fastener", quantity: 160 }] }),
        ...(blueprint.production && { production_batch: "BATCH-301", bay: "Forming Bay 1" }) },
      { id: "ORD-302", product: "Equipment brackets", quantity: 60, due_date: "2026-12-08", material_id: "mock_steel_coil",
        material_required: 240, production_days: 2, ...(blueprint.recipe && { components: [{ material_id: "mock_fastener", quantity: 120 }] }),
        ...(blueprint.production && { production_batch: "BATCH-302", bay: "Forming Bay 1" }) },
    ],
    suppliers: blueprint.purchasing ? [
      { id: "mock_primary_steel", name: "Northline Metals", aliases: ["northline", "northline metals"], verified: true, materials: ["mock_steel_coil"] },
      { id: "mock_alternate_steel", name: "Harbour Steel Supply", aliases: ["harbour steel"], verified: false, materials: ["mock_steel_coil"], lead_time_days: 2, max_supply: 400, price_delta_pct: 7 },
    ] : [],
    purchase_orders: blueprint.purchasing ? [
      { id: "PO-801", supplier_id: "mock_primary_steel", material_id: "mock_steel_coil", quantity: 360, due_date: "2026-11-27", expected_date: "2026-11-27", status: "open" },
    ] : [],
    plan: { allocation: "pro_rata", deferred_order_ids: [] },
  };
}

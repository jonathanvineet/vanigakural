import type { FactoryState, MaterialId, Order, OrderId, SupplierId, Unit } from "@/contracts";
import rows from "./rows.json";

const itemCodes = { 11: "cement", 12: "manufactured_sand", 13: "coarse_aggregate", 14: "rebar" } as const;
const supplierCodes = { 31: "bay_cement", 32: "delta_build", 33: "ridge_aggregates", 34: "span_steel" } as const;
const materialAliases: Record<keyof typeof itemCodes, string[]> = {
  11: ["cement", "opc", "opc cement"],
  12: ["m sand", "m-sand", "manufactured sand", "sand"],
  13: ["aggregate", "coarse aggregate", "stone chips", "20 mm aggregate"],
  14: ["rebar", "steel bars", "reinforcement steel", "fe500 rebar"],
};
const supplierAliases: Record<keyof typeof supplierCodes, string[]> = {
  31: ["bay cement"], 32: ["delta build"], 33: ["ridge aggregates"], 34: ["span steel"],
};
export const PRECAST_FACTORY = rows.factorymaster[0].factory;

function requireRow<T>(row: T | undefined, label: string): T {
  if (!row) throw new Error(`Precast fixture: missing ${label}`);
  return row;
}

function materialId(id: number): MaterialId {
  return requireRow(itemCodes[id as keyof typeof itemCodes], `material ${id}`);
}

function supplierId(id: number | null): SupplierId {
  return requireRow(id == null ? undefined : supplierCodes[id as keyof typeof supplierCodes], `supplier ${id}`);
}

export function createPrecastSeed(): FactoryState {
  const factory = rows.factorymaster[0];
  const orders: Order[] = rows.prdnorder_breakup.flatMap((link) => {
    const element = requireRow(rows.elementdata.find((row) => row.eid === link.eid), `element ${link.eid}`);
    if (element.casteddate) return [];
    const batch = requireRow(rows.prdnorder.find((row) => row.idPrdnorder === link.idPrdnorder && row.idfactorymaster === factory.idfactorymaster), "production batch");
    const plan = requireRow(rows.plandetails.find((row) => row.eid === link.eid && rows.plan.some((header) => header.PlanID === row.PlanID)), "casting plan");
    const bay = requireRow(rows.baymaster.find((row) => row.idbaymaster === plan.bayid), "bay");
    const project = requireRow(rows.projectmaster.find((row) => row.idProjectCode === element.idProjectCode), "project");
    const order = requireRow(rows.order.find((row) => row.Orderid === element.orderid && row.OrderType === "Sales"), "sales order");
    const line = requireRow(rows.orderdetails.find((row) => row.Orderid === order.Orderid && row.idItem === element.iditem), "sales order line");
    const lot = requireRow(rows.mock_element_lots.find((row) => row.eid === element.eid), "lot assumptions");
    requireRow(rows.mixdesign.find((row) => row.idmixdesign === element.idmixdesign), "mix design");
    const demand = new Map<MaterialId, number>();
    const add = (id: number, amount: number) => {
      const key = materialId(id);
      demand.set(key, (demand.get(key) ?? 0) + amount);
    };
    const volume = line.OrderQuantity * lot.volume_m3_per_unit;
    for (const ingredient of rows.mixdesigndetails.filter((row) => row.idmixdesign === element.idmixdesign)) {
      add(ingredient.iditem, ingredient["Quantity/CUM"] * volume);
    }
    const drawing = requireRow(rows.elementdwg.find((row) => row.dwgid === element.steeldwg && row.idProjectCode === project.idProjectCode), "steel drawing");
    for (const material of rows.dwgmaterialdata.filter((row) => row.dwgid === drawing.dwgid)) {
      add(material.iditem, material.theoqty * line.OrderQuantity);
    }
    const primary = requireRow(demand.get("cement"), "cement requirement");
    demand.delete("cement");
    return [{
      id: `ORD-${order.OrderNo}` as OrderId,
      product: line.Description, quantity: line.OrderQuantity, due_date: order.DeliveryDate,
      material_id: "cement", material_required: primary, production_days: lot.casting_days,
      components: [...demand].map(([material_id, quantity]) => ({ material_id, quantity })),
      project: project.ProjectName, production_batch: `CAST-${batch.prdnno}`, bay: bay.bayname,
    }];
  });

  return {
    materials: rows.itemmaster.filter((row) => Object.hasOwn(itemCodes, row.idItem)).map((row) => {
      const stock = rows.stock_daily.filter((item) => item.idfactorymaster === factory.idfactorymaster && item.iditem === row.idItem)
        .sort((a, b) => b.StockDate.localeCompare(a.StockDate))[0];
      const opening = rows.openingstock.filter((item) => item.idItem === row.idItem && item.idGodown === factory.idfactorymaster)
        .sort((a, b) => b["Date Stock"].localeCompare(a["Date Stock"]))[0];
      return {
        id: materialId(row.idItem), name: row.ItemName, unit: row.Unit as Unit,
        on_hand: stock?.ClosingQty ?? opening?.Quantity ?? 0,
        aliases: materialAliases[row.idItem as keyof typeof itemCodes],
      };
    }),
    orders,
    suppliers: rows.ledgermaster.filter((row) => Object.hasOwn(supplierCodes, row.idLedger)).map((row) => {
      const offer = rows.mock_supplier_offers.find((item) => item.idLedger === row.idLedger);
      const purchased = rows.order.filter((item) => item.OrderType === "Purchase" && item.VendorId === row.idLedger);
      return {
        id: supplierId(row.idLedger), name: row.LedgerName, aliases: supplierAliases[row.idLedger as keyof typeof supplierCodes],
        verified: !offer,
        materials: offer ? [materialId(offer.idItem)] : rows.orderdetails
          .filter((line) => purchased.some((header) => header.Orderid === line.Orderid)).map((line) => materialId(line.idItem)),
        ...(offer && { lead_time_days: offer.lead_days, max_supply: offer.capacity_kg, price_delta_pct: offer.premium_pct }),
      };
    }),
    purchase_orders: rows.order.filter((row) => row.OrderType === "Purchase").flatMap((row) => {
      const lines = rows.orderdetails.filter((line) => line.Orderid === row.Orderid);
      return lines.map((line) => ({
        id: lines.length === 1 ? `PO-${row.OrderNo}` : `PO-${row.OrderNo}-${line.idorderdetails}`,
        supplier_id: supplierId(row.VendorId), material_id: materialId(line.idItem), quantity: line.OrderQuantity,
        due_date: row.DeliveryDate, expected_date: row.DeliveryDate, status: "open" as const,
      }));
    }),
    plan: { allocation: "pro_rata", deferred_order_ids: [] },
  };
}

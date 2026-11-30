// Export the same fictional rows the app uses into empty, standalone MySQL tables.
import { readFileSync } from "node:fs";

const rows = JSON.parse(readFileSync(new URL("../src/data/precast/rows.json", import.meta.url), "utf8"));
const keys = {
  factorymaster: ["idfactorymaster"], baymaster: ["idbaymaster"], projectmaster: ["idProjectCode"],
  itemmaster: ["idItem"], ledgermaster: ["idLedger"], mixdesign: ["idmixdesign"],
  mixdesigndetails: ["idmixdesign", "iditem"], elementdwg: ["dwgid"], dwgmaterialdata: ["dwgid", "iditem"],
  openingstock: ["Date Stock", "idItem", "idGodown"], stock_daily: ["idfactorymaster", "iditem", "StockDate"],
  order: ["Orderid"], orderdetails: ["idorderdetails"], prdnorder: ["idPrdnorder"],
  elementdata: ["eid"], prdnorder_breakup: ["idPrdnorder", "eid"],
  plan: ["PlanID"], plandetails: ["PlanID", "eid"], mock_element_lots: ["eid"], mock_supplier_offers: ["idLedger", "idItem"],
};

const identifier = (name) => "`" + name.replaceAll("`", "``") + "`";
const literal = (value) => value == null ? "NULL" : typeof value === "number" ? String(value) : "CONVERT(0x" + Buffer.from(value).toString("hex") + " USING utf8mb4)";
const valuesType = (values) => {
  const example = values.find((value) => value != null);
  if (typeof example === "number") return values.every((value) => value == null || Number.isInteger(value)) ? "INT" : "DECIMAL(14, 4)";
  if (typeof example === "string" && /^\d{4}-\d{2}-\d{2}$/.test(example)) return "DATE";
  return "VARCHAR(255)";
};

process.stdout.write("-- Fictional Vanigakural data. Run in a new empty MySQL database.\n");
for (const [table, records] of Object.entries(rows)) {
  const columns = Object.keys(records[0]);
  const definition = columns.map((column) => {
    const values = records.map((record) => record[column]);
    return `  ${identifier(column)} ${valuesType(values)}${values.some((value) => value == null) ? "" : " NOT NULL"}`;
  });
  definition.push(`  PRIMARY KEY (${keys[table].map(identifier).join(", ")})`);
  const statements = records.map((record) => `(${columns.map((column) => literal(record[column])).join(", ")})`);
  process.stdout.write(`\nCREATE TABLE ${identifier(table)} (\n${definition.join(",\n")}\n);\n`);
  process.stdout.write(`INSERT INTO ${identifier(table)} (${columns.map(identifier).join(", ")}) VALUES\n${statements.join(",\n")};\n`);
}

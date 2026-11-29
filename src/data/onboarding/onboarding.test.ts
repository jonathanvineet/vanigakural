import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { DEMO_STEPS, MANUFACTURING_DEMO_STEPS, runDemoStep } from "@/voice/demo";
import { VoiceController } from "@/voice/controller";
import { AppStore } from "@/data/store";
import { LocalStorageRepository, MemoryRepository } from "@/data/repositories";
import precastRows from "@/data/precast/rows.json";
import { MAX_SCHEMA_BYTES, readSchema, readSchemaFile } from "./schema";
import { createWorkspaceSeed, inspectSchema } from "./workspace";

const genericSQL = `
  CREATE TABLE "sales_orders" ("order_id" INT, "delivery_date" DATE);
  CREATE TABLE "materials" ("material_id" INT, "name" TEXT);
  CREATE TABLE "inventory_balances" ("material_id" INT, "on_hand" NUMERIC(10,2));
  CREATE TABLE "purchase_orders" ("supplier_id" INT, "expected_delivery_date" DATE);
  CREATE TABLE "bom_items" ("component_id" INT, "quantity_per_unit" INT);
  CREATE TABLE "production_batches" ("batch_id" INT);
`;
const genericBlueprint = { kind: "manufacturing", purchasing: true, recipe: true, production: true } as const;

it("reads SQL definitions and ignores row text and comments", () => {
  const tables = readSchema(`
    -- CREATE TABLE ignored (x INTEGER);
    /* CREATE TABLE hidden (x int); */
    INSERT INTO secrets VALUES ('value; CREATE TABLE fake (x INTEGER);', 'it''s fine');
    CREATE TABLE IF NOT EXISTS \`shop\`.\`order\` (\`Orderid\` INT, \`DeliveryDate\` DATE,
      description VARCHAR(80) DEFAULT 'literal, with (parentheses)', CONSTRAINT pk PRIMARY KEY (\`Orderid\`));
    DROP TABLE another_table;
  `, "sql");
  expect(tables).toEqual([{ name: "order", columns: ["Orderid", "DeliveryDate", "description"] }]);
});

it("maps the precast projection and ordinary manufacturing schemas", () => {
  const manifest = { tables: Object.entries(precastRows).map(([name, rows]) => ({ name, columns: Object.keys(rows[0]) })) };
  const precast = inspectSchema(readSchema(JSON.stringify(manifest), "json"));
  expect(precast.blueprint).toEqual({ kind: "precast", purchasing: true, recipe: true, production: true });
  const generic = inspectSchema(readSchema(genericSQL, "sql"));
  expect(generic.blueprint).toEqual(genericBlueprint);
  expect(createWorkspaceSeed(generic.blueprint!)).toMatchObject({
    orders: [{ id: "ORD-301", components: [{ material_id: "mock_fastener", quantity: 160 }] }, { id: "ORD-302" }],
  });
});

it("blocks incomplete schemas and refuses mislabeled, empty or oversize files", async () => {
  const result = inspectSchema(readSchema("CREATE TABLE orders (id INT); CREATE TABLE materials (id INT, name TEXT);", "sql"));
  expect(result.blueprint).toBeNull();
  expect(result.missing).toEqual(["Customer orders", "Stock position"]);
  expect(() => readSchema("CREATE TABLE inventory (material_id INT, on_hand INT;", "sql")).toThrow(/incomplete/);
  expect(() => readSchema('{"orders":[]}', "json")).toThrow(/manifest/);
  for (const [name, size] of [["schema.exe", 10], ["schema.sql", 0], ["schema.sql", MAX_SCHEMA_BYTES + 1]] as const) {
    await expect(readSchemaFile({ name, size, arrayBuffer: async () => new ArrayBuffer(0) })).rejects.toThrow();
  }
});

it("loads a separate workspace and preserves its confirmations, stock and reset seed across reload", async () => {
  const saved = new Map<string, string>();
  const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
  const store = new AppStore(new LocalStorageRepository(storage));
  expect(store.state.materials[0].id).toBe("cement");
  store.createWorkspace("Harbour Test Yard", genericBlueprint);
  const id = store.workspaces().active;
  const voice = new VoiceController(store);
  await voice.typeInstead("40 kg steel coil received");
  expect(voice.getSnapshot().pending?.event.material).toBe("mock_steel_coil");
  expect(store.state.materials[0].on_hand).toBe(320);
  voice.confirm();
  expect(store.state.materials[0].on_hand).toBe(360);
  store.switchWorkspace("demo");
  expect(store.events()).toEqual([]);
  expect(store.state.materials[0].id).toBe("cement");
  store.switchWorkspace(id);
  const reload = new AppStore(new LocalStorageRepository(storage));
  expect(reload.workspaces().active).toBe(id);
  expect(reload.state.materials[0].on_hand).toBe(360);
  expect(reload.events()).toHaveLength(1);
  reload.reset();
  expect(reload.state.materials[0].on_hand).toBe(320);
  expect(reload.events()).toEqual([]);
});

it("runs the manufacturing demo with the active workspace catalog", async () => {
  const store = new AppStore(new MemoryRepository());
  const voice = new VoiceController(store);
  await runDemoStep(voice, 0, DEMO_STEPS);
  store.createWorkspace("Forming Works", genericBlueprint);
  voice.reset();
  expect(voice.speechDictionary()).toContain("Northline Metals");
  expect(voice.speechDictionary()).not.toContain("Kumar Traders");
  for (let i = 0; i < MANUFACTURING_DEMO_STEPS.length; i++) {
    await runDemoStep(voice, i, MANUFACTURING_DEMO_STEPS);
    if (!i) expect(store.risk().at_risk_order_ids).toEqual(["ORD-301", "ORD-302"]);
  }
  expect(store.risk().at_risk_order_ids).toEqual([]);
  expect(store.decisions()[0]?.option_id).toBe("A");
});

// Optional acceptance check against the user's dump. The file is never a repo fixture.
it.skipIf(!process.env.SUPPLYGUARD_SCHEMA_TEST_FILE)("maps the supplied business dump without executing it", async () => {
  const path = process.env.SUPPLYGUARD_SCHEMA_TEST_FILE!;
  const contents = await readFile(path);
  const file = new File([contents], path.split(/[\\/]/).at(-1)!);
  const result = inspectSchema(await readSchemaFile(file));
  expect(result.tableCount).toBeGreaterThan(100);
  expect(result.blueprint).toEqual({ kind: "precast", purchasing: true, recipe: true, production: true });
});

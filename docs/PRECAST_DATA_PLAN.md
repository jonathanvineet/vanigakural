# Precast mock data plan

Vanigakural uses a fictional precast yard with linked operational records based on the supplied schema. The app loads the fixture directly. This workflow is independent of company onboarding.

| Schema area | App use |
|---|---|
| `factorymaster`, `baymaster`, `projectmaster` | One yard, one casting bay and two projects |
| `order`, `orderdetails`, `ledgermaster` | Customer commitments and open material purchase lines. The original promise and current ETA appear separately. |
| `prdnorder`, `prdnorder_breakup`, `elementdata`, `plan`, `plandetails` | Connect scheduled uncast lots to the customer orders and show the project, batch and bay. A completed lot remains in the mock records and creates no future casting demand. |
| `mixdesign`, `mixdesigndetails`, `elementdwg`, `dwgmaterialdata` | Compute concrete inputs as kilograms per cubic metre times total lot volume, and rebar as drawing kilograms per unit times lot size. |
| `itemmaster`, `openingstock`, `stock_daily` | Material names, units and opening balances. The latest closing stock seeds on-hand stock. |
| `mock_element_lots`, `mock_supplier_offers` | Document invented lot sizes, casting effort and alternate material availability. |

## Implementation and checks

1. Seed only the operational tables above with fictional rows and map them into the app without running the source dump. Keep an independent storage key for the new mock yard so the earlier aluminium demo history stays intact.
2. Simulate one casting bay with Monday–Friday capacity. Each lot requires cement, manufactured sand, aggregate and steel. Progress is limited by whichever input runs out first. The schedule continues to prioritize customer due dates. Casting effort is supplied in fictional lot assumptions. Plan dates are reference metadata. The engine does not model individual moulds, curing, shift calendars, dispatch or erection constraints.
3. Run a partial rebar receipt and a cement delay in the offline demo. Check that the receipt reduces the open quantity on its purchase line, both casting lots are flagged after the delay, and the alternate cement scenario restores the simulated plan. Suppress a replacement offer from a supplier that already has an open order for that material.
4. Check that the original aluminium tests still pass and that missing rebar can independently stall the new schedule.

## Use the mock tables

The source of truth is [rows.json](../src/data/precast/rows.json). Export it with:

```powershell
node scripts/print-precast-sql.mjs > precast-mock.sql
```

Use an empty MySQL database. The export defines a standalone projection of the original schema with primary keys and mock inserts. It includes only the columns needed by the app and the fictional assumptions. The projection does not contain HR, accounts, user data or any original business records. The forecast is an illustrative scenario. Field validation would require actual timestamped operational records and outcomes.

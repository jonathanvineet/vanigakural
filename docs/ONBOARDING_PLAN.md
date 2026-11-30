# Schema-based onboarding

The **Onboard** button opens an inline setup on the production desk. A user can preview a schema before creating a mock workspace. Harbour Precast Works is always available from the workspace picker.

## Flow

1. **Read the file locally.** Accept a SQL dump with explicit `CREATE TABLE` definitions, a plain-text schema export, or a JSON table manifest. The limit is 5 MB and 500 tables. The reader uses table and column names. SQL is never executed and row data is neither imported nor saved.
2. **Match the planning tables.** Require customer orders with a promised date, a material catalog with item names, and inventory with an item reference and quantity. Display the table matched for each role and block creation if a required role is missing. Order lines, supplier deliveries, recipes, and production batches appear as optional matches.
3. **Generate a mock plan.** The supplied casting schema selects the Harbour Precast recipe and multi-input lots. Recognized general manufacturing schemas get fictional steel-coil orders and stock. A matched procurement table adds open deliveries and a recovery walkthrough. A matched recipe adds secondary demand. A matched production table adds batch references.
4. **Open the workspace.** Save the chosen name and mock plan configuration in browser storage. Subsequent stock updates, recovery decisions, resets, and exports apply to the selected workspace. Speech extraction and Wispr vocabulary use that workspace’s material, supplier and order names. Generic mock workspaces use local extraction.

## Try it

Choose **Onboard**, upload the supplied SQL schema, review the mapped tables, name the workspace, and select **Create mock workspace**. Choose **Try sample schema** to exercise the manufacturing path without a file. The sample manifest is in [example-schema.json](../src/data/onboarding/example-schema.json).

The matcher checks recognized table names and required columns. It does not infer arbitrary ERP relationships or read original rows. The JSON manifest accepts a `tables` array containing objects with `name` and `columns`, where columns are names or objects with a `name` field. Unsupported exports can be represented using the supported manifest names.

## Verification

Automated checks exercise the two schema families, ignored SQL row text, invalid files, the active workspace catalog, persisted state isolation, and the generic recovery walkthrough. To repeat the optional check against a private local dump, set `SUPPLYGUARD_SCHEMA_TEST_FILE` to its path and run `npm test`. Keep private dumps outside the repository.

export const MAX_SCHEMA_BYTES = 5 * 1024 * 1024;
export type Table = { name: string; columns: string[] };

function* sqlTokens(text: string) {
  // Strings and comments are skipped as tokens so embedded text cannot turn into DDL.
  const token = /\s+|--[^\r\n]*|#[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:''|\\[\s\S]|[^'\\])*'|\$([a-zA-Z_]\w*|)\$[\s\S]*?\$\1\$|`(?:``|[^`])+`|"(?:""|[^"])+"|\[(?:\]\]|[^\]])+\]|[\p{L}\p{N}_$]+|[\s\S]/gu;
  for (const match of text.matchAll(token)) {
    const value = match[0];
    if (/^\s|^--|^#|^\/\*/.test(value)) continue;
    if (value.startsWith("'") || /^\$[a-zA-Z_\d]*\$/.test(value)) yield { value: "", name: false };
    else if (/^[`"\[]/.test(value) && value.length > 1) {
      yield { value: value.slice(1, -1).replaceAll(value.at(-1)!.repeat(2), value.at(-1)!), name: true, quoted: true };
    } else yield { value, name: /^[\p{L}_$]/u.test(value) };
  }
}

function parseDDL(text: string): Table[] {
  const tables: Table[] = [];
  const tokens = sqlTokens(text);
  const take = () => tokens.next().value;
  const skipStatement = () => {
    for (let token = take(); token; token = take()) if (token.value === ";" && !token.quoted) return;
  };
  const is = (token: ReturnType<typeof take>, value: string) => !token?.quoted && token?.value.toLowerCase() === value;
  const constraints = new Set(["primary", "unique", "constraint", "foreign", "key", "index", "check", "fulltext", "spatial", "exclude", "like"]);
  for (const start of tokens) {
    if (is(start, ";")) continue;
    if (!is(start, "create")) { skipStatement(); continue; }
    let next = take();
    if (is(next, "temporary") || is(next, "temp") || is(next, "unlogged")) next = take();
    if (!is(next, "table")) { if (!is(next, ";")) skipStatement(); continue; }
    let name = take();
    if (is(name, "if")) {
      if (!is(take(), "not") || !is(take(), "exists")) throw new Error("Invalid CREATE TABLE definition.");
      name = take();
    }
    if (!name?.name) throw new Error("A CREATE TABLE statement is missing its table name.");
    let open = take();
    while (is(open, ".")) {
      name = take();
      if (!name?.name) throw new Error("Invalid qualified table name.");
      open = take();
    }
    if (!is(open, "(")) throw new Error("Use a schema with explicit CREATE TABLE column definitions.");
    const columns: string[] = [];
    let depth = 1;
    let first = true;
    for (let token = take(); token; token = take()) {
      if (is(token, ")")) {
        if (--depth === 0) break;
      } else if (is(token, "(")) depth++;
      else if (is(token, ";")) throw new Error("A CREATE TABLE definition is incomplete.");
      else if (depth === 1 && is(token, ",")) first = true;
      else if (depth === 1 && first) {
        if (token.name && (token.quoted || !constraints.has(token.value.toLowerCase()))) columns.push(token.value);
        first = false;
      }
    }
    if (depth || !columns.length) throw new Error("A CREATE TABLE definition has no readable columns or is incomplete.");
    tables.push({ name: name.value, columns });
    if (tables.length > 500) throw new Error("Use a schema with at most 500 tables.");
    skipStatement();
  }
  return tables;
}

function parseJSON(text: string): Table[] {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("This is not valid JSON."); }
  if (!value || typeof value !== "object" || !("tables" in value) || !Array.isArray(value.tables)) {
    throw new Error('Use a JSON schema manifest with a "tables" array.');
  }
  if (value.tables.length > 500) throw new Error("Use a schema with at most 500 tables.");
  return value.tables.map((table) => {
    if (!table || typeof table.name !== "string" || !Array.isArray(table.columns)) {
      throw new Error("Each table needs a name and a columns array.");
    }
    const columns = table.columns.map((column: unknown) =>
      typeof column === "string" ? column : column && typeof column === "object" && "name" in column ? column.name : null);
    if (columns.some((column: unknown) => typeof column !== "string" || !column.trim() || column.length > 128)) {
      throw new Error("Each column needs a valid name.");
    }
    return { name: table.name, columns };
  });
}

export const normalizedName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function readSchema(text: string, format: "sql" | "json"): Table[] {
  if (!text.trim()) throw new Error("The schema file is empty.");
  if (new TextEncoder().encode(text).byteLength > MAX_SCHEMA_BYTES) throw new Error("Choose a schema file no larger than 5 MB.");
  if (/\0/.test(text)) throw new Error("Choose a plain-text SQL or JSON file.");
  const tables = format === "json" ? parseJSON(text) : parseDDL(text);
  if (!tables.length) throw new Error("No table definitions found. Export the database structure and try again.");
  const unique = new Set<string>();
  for (const table of tables) {
    const name = normalizedName(table.name);
    if (!name || table.name.length > 128 || table.columns.length === 0 || table.columns.length > 500) {
      throw new Error("A table has an invalid name or column count.");
    }
    if (unique.has(name)) throw new Error(`Multiple tables share the name ${table.name}. Upload a schema for one database.`);
    unique.add(name);
  }
  return tables;
}

export async function readSchemaFile(file: Pick<File, "name" | "size" | "arrayBuffer">) {
  if (!/\.(sql|json|txt)$/i.test(file.name)) throw new Error("Choose a .sql, .json or .txt schema file.");
  if (!file.size || file.size > MAX_SCHEMA_BYTES) throw new Error("Choose a non-empty file no larger than 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Support UTF-8 and Windows PowerShell's UTF-16 SQL export.
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : null;
  let text: string;
  try { text = new TextDecoder(utf16 ?? "utf-8", { fatal: true }).decode(bytes); }
  catch { text = new TextDecoder("windows-1252").decode(bytes); }
  return readSchema(text, /\.json$/i.test(file.name) || /^\s*\{/.test(text) ? "json" : "sql");
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { readSchema, readSchemaFile } from "@/data/onboarding/schema";
import { createWorkspaceSeed, inspectSchema, type Blueprint } from "@/data/onboarding/workspace";
import example from "@/data/onboarding/example-schema.json";

export function OnboardWorkspace({ onClose, onCreate, locked }: {
  onClose: () => void;
  onCreate: (name: string, blueprint: Blueprint) => void;
  locked: boolean;
}) {
  const [name, setName] = useState("");
  const [result, setResult] = useState<ReturnType<typeof inspectSchema> | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const fileRequest = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const preview = result?.blueprint ? createWorkspaceSeed(result.blueprint) : null;

  async function selectFile(file?: File) {
    const request = ++fileRequest.current;
    setError("");
    setResult(null);
    setReading(Boolean(file));
    if (!file) return;
    try {
      const schema = await readSchemaFile(file);
      if (request === fileRequest.current) setResult(inspectSchema(schema));
    } catch (error) {
      if (request === fileRequest.current) setError(error instanceof Error ? error.message : "The file could not be read.");
    } finally {
      if (request === fileRequest.current) setReading(false);
    }
  }

  function useExample() {
    fileRequest.current++;
    if (fileInput.current) fileInput.current.value = "";
    setReading(false);
    setError("");
    setResult(inspectSchema(readSchema(JSON.stringify(example), "json")));
    setName((current) => current || "Example Forming Works");
  }

  function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !result?.blueprint || reading || locked) return;
    try { onCreate(name.trim(), result.blueprint); }
    catch (error) { setError(error instanceof Error ? error.message : "The workspace could not be created."); }
  }

  return (
    <section id="sg-onboard" className="sg-entry sg-onboard" aria-labelledby="sg-onboard-heading">
      <div className="sg-onboard-header">
        <h2 id="sg-onboard-heading" ref={heading} tabIndex={-1}>Onboard a company</h2>
        <button type="button" onClick={() => { fileRequest.current++; onClose(); }}>Cancel</button>
      </div>
      <p>Upload your database structure to preview a workspace with fictional customer orders and stock.</p>
      <form className="sg-form" onSubmit={create}>
        <label htmlFor="sg-schema">Schema file</label>
        <input type="file" id="sg-schema" ref={fileInput} accept=".sql,.txt,.json" aria-describedby="sg-schema-help"
          onChange={(event) => void selectFile(event.currentTarget.files?.[0])} />
        <p id="sg-schema-help">SQL definitions or a JSON table manifest, up to 5 MB. The file stays in this browser.</p>
        <button type="button" onClick={useExample}>Try sample schema</button>
        {reading && <p role="status">Reading table definitions…</p>}
        {error && <p className="sg-warning" role="alert">{error}</p>}
        {result && <div className="sg-schema-preview">
          <h3>Schema preview</h3>
          <p role="status">{result.tableCount} tables found{result.blueprint ? ` · ${result.blueprint.kind === "precast" ? "Precast" : "Manufacturing"} mock plan` : ""}</p>
          {result.missing.length > 0 && <p className="sg-warning" role="alert">
            Couldn’t map {result.missing.join(", ").toLowerCase()}. Check the table names and required columns in your export.
          </p>}
          <dl>{result.relations.map((relation) => <div key={relation.key}>
            <dt>{relation.label}</dt><dd>{relation.table ?? "No match"}</dd>
          </div>)}</dl>
          {preview && <p>{preview.orders.length} fictional customer orders · {preview.materials.length} materials · {preview.purchase_orders.length} open purchase lines</p>}
        </div>}
        {preview && <><label htmlFor="sg-company">Workspace name</label>
          <input id="sg-company" maxLength={60} required value={name} onChange={(event) => setName(event.target.value)} />
          <p>Only table definitions are used. Orders, stock, and suppliers are generated for the demo.</p>
          <button className="sg-primary" disabled={locked || !name.trim() || reading}>Create mock workspace</button></>}
      </form>
    </section>
  );
}

import { z } from "zod";
import { ErpError, ErpOrderSchema, type ErpOrderQuery, type ErpOrdersAdapter } from "./orders";

const MAX_BODY = 2 * 1024 * 1024;
const MAX_ORDERS = 500;
const path = z.string().max(200).regex(/^(?:[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*)?$/);
const parameter = z.string().min(1).max(60).regex(/^[\w$.-]+$/);
const mappingSchema = z.strictObject({
  rows: path,
  order: z.strictObject({
    id: path.min(1),
    orderNumber: path.min(1).optional(),
    status: path.min(1).optional(),
    customerId: path.min(1).optional(),
    dueDate: path.min(1).optional(),
    updatedAt: path.min(1).optional(),
  }),
  pagination: z.strictObject({
    cursorParam: parameter,
    nextCursor: path.min(1),
  }).optional(),
  limitParam: parameter.optional(),
}).refine(({ pagination, limitParam }) => !pagination || pagination.cursorParam !== limitParam);
type Mapping = z.infer<typeof mappingSchema>;
type RestSettings = { endpoint: URL; mapping: Mapping; credential?: { header: string; value: string } };

const defaultMapping: Mapping = {
  rows: "orders",
  order: { id: "id", orderNumber: "orderNumber", status: "status", customerId: "customerId", dueDate: "dueDate", updatedAt: "updatedAt" },
};

export function restSettings(env: Record<string, string | undefined>): RestSettings {
  const configured = env.ERP_ORDERS_URL?.trim();
  if (!configured) throw new ErpError("erp_not_configured", 503);
  try {
    const endpoint = new URL(configured);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.hash) throw new Error("Invalid URL");
    const mapping = env.ERP_ORDERS_MAPPING ? mappingSchema.parse(JSON.parse(env.ERP_ORDERS_MAPPING)) : defaultMapping;
    const header = env.ERP_ORDERS_AUTH_HEADER?.trim() || "Authorization";
    const value = env.ERP_ORDERS_AUTH_VALUE?.trim();
    if ((env.ERP_ORDERS_AUTH_HEADER && !value) || !/^(?:authorization|x-[a-z0-9-]+|api[-_]?key)$/i.test(header) ||
      (value && /[\r\n]/.test(value))) throw new Error("Invalid credential");
    return { endpoint, mapping, ...(value && { credential: { header, value } }) };
  } catch {
    throw new ErpError("erp_configuration_invalid", 503);
  }
}

function at(value: unknown, field?: string): unknown {
  if (field === undefined) return undefined;
  if (field === "") return value;
  return field.split(".").reduce<unknown>((node, key) =>
    node && typeof node === "object" && Object.hasOwn(node, key) ? (node as Record<string, unknown>)[key] : undefined, value);
}

function identifier(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
}

function dueDate(value: unknown) {
  const timestamp = z.iso.datetime({ offset: true }).safeParse(value);
  return timestamp.success ? timestamp.data.slice(0, 10) : value;
}

async function boundedJson(response: Response): Promise<unknown> {
  const body = response.body;
  if (!body) throw new ErpError("erp_invalid_response", 502);
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BODY) {
        await reader.cancel().catch(() => {});
        throw new ErpError("erp_invalid_response", 502);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export class RestErpOrdersAdapter implements ErpOrdersAdapter {
  constructor(private settings: RestSettings, private request: typeof fetch = fetch) {}

  async listOrders({ limit, cursor, signal }: ErpOrderQuery) {
    const { mapping } = this.settings;
    if ((cursor !== undefined && !mapping.pagination) || (limit !== undefined && !mapping.limitParam)) {
      throw new ErpError("erp_unsupported_query", 400);
    }
    const endpoint = new URL(this.settings.endpoint);
    if (mapping.limitParam) endpoint.searchParams.set(mapping.limitParam, String(limit ?? 50));
    if (cursor && mapping.pagination) endpoint.searchParams.set(mapping.pagination.cursorParam, cursor);
    const headers = new Headers({ Accept: "application/json" });
    if (this.settings.credential) headers.set(this.settings.credential.header, this.settings.credential.value);
    const timeout = AbortSignal.timeout(8000);
    let response: Response;
    try {
      response = await this.request(endpoint, {
        method: "GET", headers, redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, timeout]),
      });
    } catch {
      throw timeout.aborted ? new ErpError("erp_timeout", 504) : new ErpError("erp_unavailable", 502);
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw new ErpError("erp_unavailable", 502);
    }
    try {
      const payload = await boundedJson(response);
      const rows = at(payload, mapping.rows);
      if (!Array.isArray(rows) || rows.length > MAX_ORDERS || (limit !== undefined && rows.length > limit)) {
        throw new ErpError("erp_invalid_response", 502);
      }
      const fields = mapping.order;
      const orders = rows.map((row) => ErpOrderSchema.parse({
        id: identifier(at(row, fields.id)),
        orderNumber: identifier(at(row, fields.orderNumber)) ?? null,
        status: at(row, fields.status) ?? null,
        customerId: identifier(at(row, fields.customerId)) ?? null,
        dueDate: dueDate(at(row, fields.dueDate)) ?? null,
        updatedAt: at(row, fields.updatedAt) ?? null,
      }));
      const rawCursor = at(payload, mapping.pagination?.nextCursor);
      const nextCursor = rawCursor == null || rawCursor === "" ? null : z.string().max(512).parse(identifier(rawCursor));
      return { orders, nextCursor };
    } catch {
      throw timeout.aborted ? new ErpError("erp_timeout", 504) : new ErpError("erp_invalid_response", 502);
    }
  }
}

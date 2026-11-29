import { z } from "zod";

const id = z.string().trim().min(1).max(200);
export const ErpOrderSchema = z.object({
  id,
  orderNumber: id.nullable(),
  status: z.string().trim().min(1).max(100).nullable(),
  customerId: id.nullable(),
  dueDate: z.iso.date().nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type ErpOrder = z.infer<typeof ErpOrderSchema>;

export type ErpOrderQuery = { limit?: number; cursor?: string; signal: AbortSignal };
export type ErpOrderPage = { orders: ErpOrder[]; nextCursor: string | null };

export interface ErpOrdersAdapter {
  listOrders(query: ErpOrderQuery): Promise<ErpOrderPage>;
}

export class ErpError extends Error {
  constructor(readonly code: "erp_not_configured" | "erp_configuration_invalid" | "erp_unsupported_query" |
    "erp_unavailable" | "erp_invalid_response" | "erp_timeout", readonly status: 400 | 502 | 503 | 504) {
    super(code);
  }
}

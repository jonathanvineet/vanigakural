import { ErpError, type ErpOrdersAdapter } from "./orders";
import { RestErpOrdersAdapter, restSettings } from "./rest-orders";

export function createErpOrdersAdapter(env: Record<string, string | undefined> = process.env): ErpOrdersAdapter {
  switch (env.ERP_ORDERS_ADAPTER?.trim() || "rest") {
    case "rest": return new RestErpOrdersAdapter(restSettings(env));
    default: throw new ErpError("erp_configuration_invalid", 503);
  }
}

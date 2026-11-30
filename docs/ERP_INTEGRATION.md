# Live ERP orders

`GET /api/erp/orders` reads the configured ERP at request time. Its response contains normalized orders, a continuation cursor when supported, and `fetchedAt` for the time of the read. Data visibility is subject to the upstream ERP's own update delays.

The existing dashboard and mock workspaces continue to use their current data. This endpoint provides the read contract for a future live workspace.

## Configuration

Use `.env.local` for local development or pass the variables at deployment. Use a read-only ERP credential scoped to the intended tenant or company. The route requires its own `Authorization: Bearer <ERP_READ_TOKEN>` header. Keep that token on the calling backend.

| Setting | Purpose |
|---|---|
| `ERP_READ_TOKEN` | A strong token for callers of SUPPLYGUARD's endpoint |
| `ERP_ORDERS_ADAPTER` | Defaults to `rest`. A vendor adapter can implement the same interface later. |
| `ERP_ORDERS_URL` | Exact trusted HTTPS collection URL, including any fixed tenant or company query parameters |
| `ERP_ORDERS_AUTH_HEADER` | Upstream credential header. Defaults to `Authorization`. |
| `ERP_ORDERS_AUTH_VALUE` | Upstream credential value, such as `Bearer …` or an API key |
| `ERP_ORDERS_MAPPING` | Optional JSON field mapping. The default expects an `orders` array and the normalized field names. |

For an ERP with nested JSON, use a single-line mapping in the environment:

```json
{
  "rows": "data.salesOrders",
  "order": {
    "id": "internalId",
    "orderNumber": "documentNumber",
    "status": "state",
    "customerId": "customer.id",
    "dueDate": "requestedDate",
    "updatedAt": "modifiedAt"
  },
  "limitParam": "pageSize",
  "pagination": { "cursorParam": "pageToken", "nextCursor": "data.nextPageToken" }
}
```

Set `rows` to an empty string for a root array. Only `id` is required per order. Optional fields are returned as `null` when absent. Map due dates to ISO dates or ISO timestamps, with the date portion preserved. `updatedAt` uses an ISO timestamp with a time zone. Status text follows the ERP's vocabulary.

## Request and response

- Omit query parameters for the first read. If `limitParam` is configured, the adapter requests 50 rows by default. `limit` accepts 1–200 with that mapping.
- Pass `nextCursor` back as the `cursor` query parameter when cursor pagination is configured. The adapter passes it as a value to the same configured endpoint.
- The route returns a fresh response on each request. It accepts up to 500 orders and 2 MB per upstream response and times out after 8 seconds.
- Missing configuration returns `503`. Invalid caller authentication returns `401`. The API reports upstream failures as `502` or `504` and omits credentials and raw upstream errors.

The REST adapter covers JSON collection endpoints with static header authentication and optional cursor pagination. For ERPs that need OAuth token refresh, OData next links, GraphQL, SOAP, or a proprietary protocol, add an implementation of `ErpOrdersAdapter` and register it in `src/erp/adapter.ts`. The route and caller contract stay the same.

Once the ERP is identified, its read-only endpoint, authentication flow, a redacted example response, pagination behavior, and definitions of order status and due date will determine the adapter configuration.

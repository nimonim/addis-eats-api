# Addis Eats API Standard

## Global Error Response Contract

All error responses returned by `addis-eats-api` conform to a uniform 5-field JSON payload produced by `AllExceptionsFilter`:

```json
{
  "statusCode": 400,
  "message": [
    "phone must be a TeleBirr number: 09xxxxxxxx or +2519xxxxxxxx"
  ],
  "path": "/api/orders",
  "timestamp": "2026-12-08T02:45:00.000Z",
  "requestId": "req-12345"
}
```

### Field Definitions

| Field | Type | Description |
| --- | --- | --- |
| `statusCode` | `number` | HTTP status code (`400`, `402`, `404`, `409`, `422`, `500`, etc.) |
| `message` | `string \| string[]` | Human-readable error message or array of validation error strings |
| `path` | `string` | Request URL path (`request.originalUrl`) |
| `timestamp` | `string` | UTC ISO-8601 timestamp (`new Date().toISOString()`) |
| `requestId` | `string \| null` | Value of the `x-request-id` request header, or `null` if omitted |

### Status Code Mapping

- **400 Bad Request**: DTO validation failures (including `forbidNonWhitelisted`), malformed path/query parameters, `InvalidRestaurantReferenceError`.
- **402 Payment Required**: `PaymentDeclinedError`.
- **404 Not Found**: `OrderNotFoundError`, `RestaurantNotFoundError`, `DishNotFoundError`.
- **409 Conflict**: `RestaurantClosedError`, `InvalidTransitionError`.
- **422 Unprocessable Entity**: `DishNotOnMenuError`.
- **500 Internal Server Error**: Unhandled errors always return `"message": "Internal server error"`. Stack traces are logged internally and never exposed to clients.

## Monetary Representation

All monetary amounts (`priceSantim`, `unitPriceSantim`, `lineTotalSantim`, `totalSantim`) are whole integers in **santim** (`1 ETB = 100 santim`), bounded between `1` and `10,000,000` (`100,000 ETB`) for individual dish prices. `totalSantim` is always computed server-side from persisted dish prices and never accepted from client payloads.

## Order Status State Machine

- `PENDING` -> `PREPARING`, `CANCELLED`
- `PREPARING` -> `ON_THE_WAY`, `CANCELLED`
- `ON_THE_WAY` -> `DELIVERED`
- `DELIVERED` -> terminal (no further transitions)
- `CANCELLED` -> terminal (no further transitions)

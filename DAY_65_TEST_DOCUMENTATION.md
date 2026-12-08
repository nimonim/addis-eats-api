# Day 65 Test Documentation — Email & Notifications System

## 1. Overview of Day 65 Email & Notifications Architecture

The Day 65 notification subsystem adds non-blocking, idempotent order email notifications to `addis-eats-api` without exposing sensitive recipient details in Pino logs or blocking HTTP responses.

### Module & File Layout

- **`src/mail/mail.types.ts`**: Defines `SendMailInput`, `MailerService`, injection token `MAILER_SERVICE`, and `maskEmail(email)` (masks local-part characters such as `almaz@example.et` -> `alm***@example.et`).
- **`src/mail/console-mailer.service.ts`**: Development/test implementation of `MailerService`. Writes rendered HTML previews to `./tmp/mail/${Date.now()}.html` and logs masked metadata via `PinoLogger` without logging full email addresses or message bodies.
- **`src/mail/smtp-mailer.service.ts`**: Production `MailerService` provider selected when `process.env.NODE_ENV === 'production'`.
- **`src/mail/mail-template.service.ts`**: Compiles Handlebars templates (`src/mail/templates/order-confirmed.hbs` and `src/mail/templates/order-confirmed.txt`), registers the `formatEtb` helper (`src/common/utils/money.util.ts`), and builds confirmation and status-change emails.
- **`src/mail/mail.module.ts`**: Binds `MAILER_SERVICE` dynamically between `ConsoleMailerService` and `SmtpMailerService` based on `NODE_ENV`.
- **`src/notifications/notifications.service.ts`**: Exposes `orderPlaced(order)` and `orderStatusChanged(order, newStatus)`:
  - Resolves recipients strictly on the server from `order.user?.email` or the restaurant's `ownerEmail`.
  - Enforces in-memory idempotency (`order-confirmed:${order.id}` and `order-status:${order.id}:${newStatus}`).
  - Dispatches `this.mailer.send(...)` without `await`, attaching `.catch(...)` to log failures through `PinoLogger` without throwing to callers.
- **`src/orders/orders.service.ts`**: Resolves server-side customer identity (`order.user`), supports optional `Idempotency-Key` retries in `OrdersService.create`, calls `notificationsService.orderPlaced(saved)` out of the request path, and calls `notificationsService.orderStatusChanged(saved, saved.status)` on status transitions.

---

## 2. API Endpoint Specifications & Swagger Schemas

Swagger UI is served at both `/docs` and `/api/docs` (disabled when `NODE_ENV === 'production'`), and exported to `openapi.json` when `EXPORT_OPENAPI=1`.

### Affected `Orders` Endpoints (`@ApiTags('Orders')`)

| Method & Path | Summary | Request Headers / Body | Responses |
| --- | --- | --- | --- |
| `POST /api/orders` | Create a new food delivery order | Optional `Idempotency-Key`, `x-api-key`, `x-request-id`; Body: `CreateOrderDto` (`restaurantId`, `phone`, `lines: OrderLineDto[]`, optional `isScheduled`, `scheduledFor`; `email` and `totalSantim` rejected by `forbidNonWhitelisted`) | `201 OrderResponseDto`, `400`, `404`, `409`, `422` |
| `GET /api/orders` | List all placed orders | `x-api-key` | `200 OrderResponseDto[]` |
| `GET /api/orders/:id` | Get a single order by ID | Path `id: number` | `200 OrderResponseDto`, `400`, `404` |
| `PATCH /api/orders/:id/status` | Transition an order to a new delivery status | Path `id: number`; Body: `UpdateOrderStatusDto` (`status`) | `200 OrderResponseDto`, `400`, `404`, `409` |
| `POST /api/orders/:id/cancel` | Cancel an active order if transition is permitted | Path `id: number` | `200 OrderResponseDto`, `400`, `404`, `409` |

### Response Schema (`OrderResponseDto`)

- `id`: `number`
- `restaurantId`: `number`
- `phone`: `string`
- `user`: `{ name: string, email: string }` (optional, server-resolved)
- `lines`: `Array<{ dishId: number, dishName: string, unitPriceSantim: number, quantity: number, lineTotalSantim: number }>`
- `totalSantim`: `number` (strictly server-calculated)
- `status`: `'PENDING' | 'PREPARING' | 'ON_THE_WAY' | 'DELIVERED' | 'CANCELLED'`
- `isScheduled`: `boolean`
- `scheduledFor`: `string (date-time) | null`
- `createdAt`: `string (date-time)`

---

## 3. Test Scenarios & Automated E2E Results

Executed via `npm run test:e2e` (`jest --config ./test/jest-e2e.json` in `test/app.e2e-spec.ts`) — **19/19 tests passed**.

| Scenario | Verified Behavior | Result |
| --- | --- | --- |
| **Success Flow & Template Rendering** | `POST /api/orders` with `restaurantId: 1`, `phone: "+251911223344"`, and 2 lines returns `201 Created` (`totalSantim: 115000`), triggers `NotificationsService.orderPlaced`, and writes `./tmp/mail/1796700165253.html`. | Passed |
| **Mailer Failure Resilience** | Overrode `MAILER_SERVICE` to throw `Error('SMTP connection refused')`. `POST /api/orders` still completed with `201 Created` and logged the failure via `PinoLogger` without propagating the exception. | Passed |
| **Idempotency (HTTP + Service)** | Sent duplicate `POST /api/orders` requests with `Idempotency-Key: idem-order-key-1` followed by a direct `notificationsService.orderPlaced(firstOrder)` call. Returned the same `order.id` and invoked `mailer.send` exactly once (`order-confirmed:${order.id}`). | Passed |
| **Pino Log Redaction** | Verified stdout JSON logs contain `authorization: "[redacted]"`, `x-api-key: "[redacted]"`, `phone: "[redacted]"`, and masked email `alm***@example.et`, with zero occurrences of `+251911223344`, `almaz@example.et`, or raw HTML bodies. | Passed |
| **Server-Side Recipient Enforcement** | Sending `email` in `POST /api/orders` body is rejected with HTTP `400 Bad Request` (`whitelist: true`, `forbidNonWhitelisted: true`). | Passed |

---

## 4. Postman Collection & Execution Guide

Collection file: `postman/addis-eats-api.postman_collection.json`

### Included Requests & `pm.test()` Assertions

1. **`POST Create Order (201 Created)`**
   - Verifies HTTP `201`, `status === "PENDING"`, `totalSantim === 115000`, `lines.length === 2`, and saves `orderId` to collection variables.
2. **`POST Duplicate Order Trigger (Idempotency Check)`**
   - Re-sends the request with the same `Idempotency-Key` header and asserts HTTP `201` with the exact same `orderId`.
3. **`PATCH Update Order Status (PENDING -> PREPARING)`**
   - Transitions `{{orderId}}` to `PREPARING` and verifies HTTP `200` and updated `status`.
4. **`POST Reject Client-Supplied Email & totalSantim (400 Bad Request)`**
   - Asserts HTTP `400` and validates the uniform 5-field error contract (`statusCode`, `message`, `path`, `timestamp`, `requestId`).

### Postman Execution Results & Screenshot Placeholders

> Note: Automated verification of these exact payloads ran via Jest + Supertest (`19/19` passed). Run the Postman Collection Runner against `http://localhost:3000/api` (`npm run start:dev`) to capture interactive screenshots:

- **[Screenshot Placeholder 1 — Collection Runner Summary]**: Shows all 4 requests passing `pm.test()` assertions (`201 Created`, duplicate `Idempotency-Key` match, `200 OK` status transition, `400 Bad Request` 5-field error).
- **[Screenshot Placeholder 2 — Swagger UI `/api/docs`]**: Shows `Orders` tag operations (`POST /api/orders`, `PATCH /api/orders/{id}/status`) with `OrderResponseDto` and `CreateOrderDto` schemas.

---

## 5. Proof of Rendered Templates (`./tmp/mail/*.html` & Plain Text)

### Subject Line

```text
Order #1 confirmed - Yod Abyssinia Traditional Restaurant (1,150.00 ETB)
```

### Rendered HTML Preview (`./tmp/mail/1796700165253.html`, 2,696 bytes)

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Order #1 Confirmed</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f6f7f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr>
        <td style="padding:24px;background-color:#0f766e;color:#ffffff;">
          <h1 style="margin:0;font-size:20px;">Addis Eats - Order Confirmed</h1>
          <p style="margin:6px 0 0;font-size:14px;">Order #1 &middot; Yod Abyssinia Traditional Restaurant</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <p style="margin:0 0 12px;">Selam Almaz Tadesse,</p>
          <p style="margin:0 0 16px;">
            Your order <strong>#1</strong> from <strong>Yod Abyssinia Traditional Restaurant</strong>
            for delivery in <strong>Bole</strong> has been confirmed.
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border-collapse:collapse;margin-bottom:16px;">
            <thead>
              <tr style="border-bottom:2px solid #e5e7eb;text-align:left;font-size:13px;color:#4b5563;">
                <th>Qty</th>
                <th>Dish</th>
                <th style="text-align:right;">Price</th>
              </tr>
            </thead>
            <tbody>
              <tr style="border-bottom:1px solid #f3f4f6;font-size:14px;">
                <td>2x</td>
                <td>Doro Wat</td>
                <td style="text-align:right;">900.00 ETB</td>
              </tr>
              <tr style="border-bottom:1px solid #f3f4f6;font-size:14px;">
                <td>1x</td>
                <td>Beyaynetu Platter</td>
                <td style="text-align:right;">250.00 ETB</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2" style="padding-top:12px;font-weight:bold;">Total</td>
                <td style="padding-top:12px;text-align:right;font-weight:bold;">1,150.00 ETB</td>
              </tr>
            </tfoot>
          </table>

          <p style="margin:24px 0 0;">
            <a href="http://localhost:3000/orders/1" style="display:inline-block;padding:12px 20px;background-color:#0f766e;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
              View Order #1
            </a>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
```

### Rendered Plain-Text Output (`src/mail/templates/order-confirmed.txt`)

```text
Addis Eats - Order Confirmed

Selam Almaz Tadesse,

Your order #1 from Yod Abyssinia Traditional Restaurant (Delivery Area: Bole) has been confirmed.

Order Items:
- 2x Doro Wat: 900.00 ETB
- 1x Beyaynetu Platter: 250.00 ETB

Total: 1,150.00 ETB

Track your order: http://localhost:3000/orders/1
```

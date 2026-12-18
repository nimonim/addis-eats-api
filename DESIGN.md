# Addis Eats API — System Design (`DESIGN.md`)

## 1. Purpose and Scope

Addis Eats API is a modular NestJS REST backend powering an Addis Ababa food delivery platform. It manages neighborhood restaurant discovery, santim-denominated menus, TeleBirr-validated customer orders with server-side pricing, role-based access control across customers, couriers, restaurant owners, and staff, asynchronous support-ticket classification, and non-blocking email notifications.

Intentionally out of scope for Module 4 are live third-party payment gateway integrations (TeleBirr/Chapa callbacks and settlement), durable external database persistence (PostgreSQL/Prisma is deferred to Module 5), distributed Redis-backed caching/throttling adapters, real SMTP relay delivery in non-production environments, and APM/OpenTelemetry metrics.

---

## 2. Data Model

### Entity-Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ ORDER : "places (customerId)"
    USER |o--o{ ORDER : "delivers (courierId, nullable)"
    USER |o--o| RESTAURANT : "owns (restaurantId, nullable)"
    USER ||--o{ SUPPORT_MESSAGE : "submits (userId)"
    RESTAURANT ||--o{ DISH : "offers (restaurantId)"
    RESTAURANT ||--o{ ORDER : "fulfills (restaurantId)"
    ORDER ||--|{ ORDER_LINE : "contains (orderId)"
    DISH ||--o{ ORDER_LINE : "snapshot ref (dishId)"
    ORDER |o--o{ SUPPORT_MESSAGE : "relates to (orderId, nullable)"

    USER {
        int id PK
        string name
        string email UK
        string phone
        enum role "customer|courier|restaurant|staff"
        int restaurantId FK "nullable"
        string passwordHash
    }
    RESTAURANT {
        int id PK
        string name
        enum area "Bole|Kazanchis|Piassa|Megenagna"
        boolean isOpen
        string ownerEmail
    }
    DISH {
        int id PK
        int restaurantId FK
        string name
        int priceSantim
    }
    ORDER {
        int id PK
        int customerId FK
        int courierId FK "nullable"
        int restaurantId FK
        string phone
        int totalSantim
        enum status "PENDING|PREPARING|ON_THE_WAY|DELIVERED|CANCELLED"
        boolean isScheduled
        datetime scheduledFor "nullable"
        datetime createdAt
    }
    ORDER_LINE {
        int id PK
        int orderId FK
        int dishId FK
        string dishName "snapshot"
        int unitPriceSantim "snapshot"
        int quantity
        int lineTotalSantim "snapshot"
    }
    SUPPORT_MESSAGE {
        int id PK
        int userId FK
        int orderId FK "nullable"
        string subject
        string message
        enum category "DELIVERY|PAYMENT|ORDER_ISSUE|GENERAL|null"
        datetime createdAt
        datetime categorizedAt "nullable"
    }
```

### System Invariants

| Invariant | Enforcing File / Layer | Status |
| --- | --- | --- |
| `totalSantim` computed server-side from dish prices; client `totalSantim` rejected | `CreateOrderDto` (DTO), `ValidationPipe` (`app.module.ts`), `OrdersService.create` + `money.util.ts` (Service) | Enforced |
| `priceSantim` is an integer between `1` and `10,000,000` (100,000 ETB) | `IsSantimConstraint` (`src/common/validators/is-santim.validator.ts`), `CreateDishDto` (DTO) | Enforced |
| `phone` matches Ethiopian TeleBirr format `/^(?:\+251\|0)9\d{8}$/` | `IsTeleBirrNumber` (`src/common/validators/is-telebirr-number.validator.ts`), `CreateOrderDto`, `RegisterDto` (DTO) | Enforced |
| `scheduledFor` required and must be future `Date` when `isScheduled` is `true` | `ScheduledNeedsTimeConstraint` (`src/common/validators/scheduled-needs-time.validator.ts`), `CreateOrderDto` (DTO) | Enforced |
| Order creation guard order: restaurant exists (`404`) -> open (`409`) -> menu match (`422`) | `OrdersService.create` (`src/orders/orders.service.ts`) (Service) | Enforced |
| Customers read only own orders; couriers read only assigned orders (`courierId`); restaurants read only own restaurant orders (`restaurantId`); stranger reads masked as `404` | `OrdersService.findAll`, `OrdersService.findOne` (`src/orders/orders.service.ts`) (Service) | Enforced |
| Customers may `DELETE /orders/:id` only on own `PENDING` orders (`403` otherwise); couriers/restaurants rejected (`403`) | `@Roles('customer', 'staff')` (`orders.controller.ts`), `OrdersService.deleteOrCancel` (`src/orders/orders.service.ts`) | Enforced |
| Restaurant owners may `PATCH /dishes/:id` only for their own `restaurantId` (cross-tenant dish masked as `404`) | `@Roles('restaurant', 'staff')`, `DishPolicy` (`dish.policy.ts`), `DishPolicyGuard` (`dish-policy.guard.ts`) | Enforced |
| Self-registration always assigns `customer`; client `roles` rejected (`400`) | `RegisterDto` + `ValidationPipe` (`forbidNonWhitelisted`), `AuthService.register` (Service) | Enforced |
| Confirmation email recipient resolved server-side and idempotent per `order-confirmed:${id}`; status changes decoupled via `EventEmitter2` -> BullMQ + WS rooms | `NotificationsService.orderPlaced`, `NotificationsListener` (`notifications.listener.ts`), `OrdersGateway`, `RestaurantsGateway` | Enforced |
| Relational FK uniqueness/cascade constraints (`email` UK, `order_lines` FK, DB transactions) | Target DB layer (Module 5) — currently in-memory `Map` stores (`Order.courierId` present in memory) | Gap (see Sec. 7) |

### Order Status Machine

Any transition not listed below throws `InvalidTransitionError` and returns **HTTP 409 Conflict**. Terminal states (`DELIVERED`, `CANCELLED`) permit zero outbound transitions.

| # | From | To | Permitted Role / Rule | Failure Status |
| --- | --- | --- | --- | --- |
| 1 | `PENDING` | `PREPARING` | `restaurant` (Restaurant accepts) | `409` / `403` |
| 2 | `PENDING` | `CANCELLED` | `customer` (Customer cancels own pending order) | `409` / `403` |
| 3 | `PENDING` | `CANCELLED` | `restaurant` (Restaurant refuses order) | `409` / `403` |
| 4 | `PREPARING` | `ON_THE_WAY` | `courier` (Courier collects order) | `409` / `403` |
| 5 | `PREPARING` | `CANCELLED` | `restaurant` (Restaurant only) | `409` / `403` |
| 6 | `ON_THE_WAY` | `DELIVERED` | `courier` (Courier completes delivery) | `409` / `403` |
| — | `DELIVERED` | *(none)* | Terminal state | `409` |
| — | `CANCELLED` | *(none)* | Terminal state | `409` |

### Field Mapping Table (`User` & `Order`)

| Entity Field | Target DB Table / Column | Input / Output DTO Field |
| --- | --- | --- |
| `User.id` | `users.id` | `AuthUserDto.id` (out) |
| `User.name` / `email` / `phone` | `users.name` / `email` / `phone` | `RegisterDto` (in) / `AuthUserDto` (out) |
| `User.role` / `restaurantId` | `users.role` / `users.restaurant_id` | Not accepted on `RegisterDto`; `AuthUserDto.role` (out) |
| `User.passwordHash` | `users.password_hash` | `RegisterDto.password` / `LoginDto.password` (in only, omitted out) |
| `Order.id` / `restaurantId` | `orders.id` / `orders.restaurant_id` | `OrderResponseDto.id` / `CreateOrderDto.restaurantId` |
| `Order.userId` (`customerId`) / `courierId` | `orders.customer_id` / `orders.courier_id` | Derived from JWT `sub` (`userId`, `courierId` nullable out) |
| `Order.phone` / `totalSantim` / `status` | `orders.phone` / `orders.total_santim` / `orders.status` | `CreateOrderDto.phone`; `totalSantim` & `status` server-derived (`OrderResponseDto`) |
| `Order.lines[]` (`unitPriceSantim`, `quantity`, `dishId`) | `order_lines` (`unit_price_santim`, `quantity`, `dish_id`) | `CreateOrderDto.lines` (`OrderLineDto[]`) / `OrderResponseDto.lines` (`OrderLineResponseDto[]`) |
| `Order.isScheduled` / `scheduledFor` / `createdAt` | `orders.is_scheduled` / `scheduled_for` / `created_at` | `CreateOrderDto.isScheduled`, `scheduledFor` / `OrderResponseDto` |

---

## 3. API Endpoint Contract

All routes are prefixed with `/api/v1` unless noted (`Swagger` at `/docs` and `/api/docs`, disabled when `NODE_ENV=production`).

| Route | Method | Auth & Role Required | Success Status & Response DTO Shape | Refusal Status Codes |
| --- | --- | --- | --- | --- |
| `/api/v1/auth/register` | `POST` | `@Public()` | `201` — `AuthUserDto` | `400`, `409`, `429` |
| `/api/v1/auth/login` | `POST` | `@Public()` | `200` — `AuthResponseDto` (`accessToken`, `refreshToken`, `user`) | `400`, `401`, `429` |
| `/api/v1/auth/logout` | `POST` | Bearer JWT (any role) | `204` — *(no content; clears user `refreshTokenHash`)* | `401`, `429` |
| `/api/v1/restaurants` | `GET` | Bearer JWT (any role) | `200` — `Page<Restaurant>` (optional `?area`, `page`, `pageSize`) | `400`, `401`, `429` |
| `/api/v1/restaurants/open` | `GET` | Bearer JWT (any role) | `200` — `Page<Restaurant>` (`page`, `pageSize`) | `400`, `401`, `429` |
| `/api/v1/restaurants/:id/dishes` | `GET` | `@Public()` | `200` — `Page<DishDto>` (`page`, `pageSize`) | `400`, `404`, `429` |
| `/api/v1/restaurants/:id` | `GET` | Bearer JWT (any role) | `200` — `Restaurant` | `400`, `401`, `404`, `429` |
| `/api/v1/restaurants` | `POST` | Bearer JWT + `@Roles('staff')` | `201` — `Restaurant` | `400`, `401`, `403`, `429` |
| `/api/v1/dishes` | `GET` | Bearer JWT (any role) | `200` — `Page<DishDto>` (optional `?restaurantId`, `page`, `pageSize`) | `400`, `401`, `429` |
| `/api/v1/dishes/:id` | `GET` | Bearer JWT (any role) | `200` — `DishDto` | `400`, `401`, `404`, `429` |
| `/api/v1/dishes` | `POST` | Bearer JWT + `@Roles('staff')` | `201` — `DishDto` | `400`, `401`, `403`, `429` |
| `/api/v1/dishes/:id` | `PATCH` | Bearer JWT + `@Roles('restaurant', 'staff')` + `@CheckPolicy('manage')` | `200` — `DishDto` (`UpdateDishDto`; emits `dish.updated`) | `400`, `401`, `403`, `404`, `429` |
| `/api/v1/orders` | `GET` | Bearer JWT (customer: own; courier: assigned `courierId`; restaurant: own `restaurantId`; staff: all) | `200` — `Page<OrderResponseDto>` (`page`, `pageSize`) | `400`, `401`, `429` |
| `/api/v1/orders/:id` | `GET` | Bearer JWT (customer: own; courier: assigned `courierId`; restaurant: own `restaurantId`; staff: all) | `200` — `OrderResponseDto` | `400`, `401`, `404`, `429` |
| `/api/v1/orders` | `POST` | Bearer JWT + `@Roles('customer', 'staff')` (optional `Idempotency-Key`) | `201` — `OrderResponseDto` | `400`, `401`, `403`, `404`, `409`, `429` |
| `/api/v1/orders/:id/status` | `PATCH` | Bearer JWT + `@Roles('restaurant', 'courier', 'customer', 'staff')` (`TRANSITIONS` + tenant scope) | `200` — `OrderResponseDto` (emits `order.status.changed`) | `400`, `401`, `403`, `404`, `409`, `429` |
| `/api/v1/orders/:id/cancel` | `POST` | Bearer JWT + `@Roles('customer', 'restaurant', 'staff')` (own scope) | `200` — `OrderResponseDto` | `400`, `401`, `403`, `404`, `409`, `429` |
| `/api/v1/orders/:id` | `DELETE` | Bearer JWT + `@Roles('customer', 'staff')` (customer: own `PENDING`; staff: any) | `200` — `OrderResponseDto` | `400`, `401`, `403`, `404`, `409`, `429` |
| `/api/v1/support-messages` | `POST` | Bearer JWT (any role) | `201` — `SupportMessage` (`category: null`) | `400`, `401`, `429` |
| `/api/v1/support-messages/:id` | `GET` | Bearer JWT (customer: own; staff: any) | `200` — `SupportMessage` | `400`, `401`, `404`, `429` |
| `/api/v1/health` | `GET` | `@Public()` | `200` — `{ status: 'ok' }` | `429` |
| `/api/v1/health/boom` | `GET` | `@Public()` (`@ApiExcludeEndpoint()`) | *(always throws for 500 masking verification)* | `500` |

**Comparison with `docs/api-standard.md`:** All error responses conform to the 5-field `{ statusCode, message, path, timestamp, requestId }` contract, integer `*Santim` rules, `Page<T>` collection envelopes, and state transitions. Remaining gaps: (1) `docs/api-standard.md` still shows `/api/orders` in its JSON example instead of `/api/v1/orders` and omits `401`, `403`, `413`, `429`; (2) `PATCH /api/v1/restaurants/:id` and `POST /api/v1/auth/refresh` are not yet implemented; (3) `/api/v1/health/boom` is a test-only failure trigger.

---

## 4. Architecture Document

### Layer Diagram (Downward-Only Dependencies)

```text
+-------------------------------------------------------------------+
| 1. HTTP / Transport Layer                                         |
|    main.ts (Helmet, CORS, 1MB Limit), Controllers, DTOs, Swagger  |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 2. Application Layer                                              |
|    Guards (Throttler, JWT, Roles), Interceptors, Filters, Pipes   |
|    Services (Auth, Restaurants, Dishes, Orders, Notifications)    |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 3. Domain Layer (imports nothing from Nest/Infra)                 |
|    Types (Restaurant, Dish, Order, User, SupportMessage)          |
|    State Machine (ORDER_TRANSITIONS), DomainErrors, money.util.ts |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 4. Infrastructure Layer                                           |
|    In-Memory Repositories + seed-state.store.ts,                  |
|    ConsoleMailerService, SmtpMailerService, Handlebars, PinoLogger|
+-------------------------------------------------------------------+
```

### Module Graph (`src/app.module.ts`)

`AppModule` imports global `ConfigModule`, `EventEmitterModule`, `BullModule` (`REDIS_URL`), `ThrottlerModule`, and `LoggerModule`, plus:
- `UsersModule` -> `AuthModule`
- `RestaurantsCoreModule` -> `DishesModule` -> `RestaurantsModule` (includes `RestaurantsGateway` listening on `@OnEvent('dish.updated')`, zero `forwardRef`)
- `MailModule` + `RestaurantsModule` + `BullModule(order-status)` -> `NotificationsModule` (includes `NotificationsListener` handling `@OnEvent('order.status.changed')`)
- `RestaurantsModule` + `DishesModule` + `NotificationsModule` -> `OrdersModule` (includes `OrdersGateway` listening on `@OnEvent('order.status.changed')`)
- Standalone leaf modules: `SupportMessagesModule`, `HealthModule`, `PaymentsModule` (scaffolded)

---

## 5. Cross-Cutting Concerns

1. **Auth:** Stateless HMAC-SHA256 Bearer JWT verified globally by `JwtAuthGuard` (`src/auth/guards/jwt-auth.guard.ts`) with `@Public()` bypass and `RolesGuard` RBAC (`src/auth/guards/roles.guard.ts`).
2. **Error Handling:** Global `AllExceptionsFilter` (`src/common/filters/all-exceptions.filter.ts`) translates `HttpException`, `DomainError`, `413` body-limit errors, and unknown `500` errors into `{ statusCode, message, path, timestamp, requestId }`.
3. **Logging:** `nestjs-pino` (`src/common/logging/logger.config.ts`) plus `LoggingInterceptor` (`src/common/interceptors/logging.interceptor.ts`) emit single-line JSON with `requestId` propagation and `[redacted]` censoring for tokens, passwords, phones, and emails.
4. **Configuration:** Global `ConfigModule.forRoot` with Joi `envValidationSchema` (`src/config/env.validation.ts`) enforces startup invariants and injects `ConfigService` everywhere with zero direct `process.env` calls outside `src/config/`.
5. **Caching:** Redis (`REDIS_URL`) is validated at startup, while current caching/idempotency (`NotificationsService.sentKeys`, `InMemoryOrderRepository.idempotencyIndex`) uses in-process memory only (Redis adapter deferred).
6. **Metrics:** Intentionally omitted for Module 4 (no Prometheus or OpenTelemetry metric collectors are wired).
7. **Health Checks:** Public `GET /api/v1/health` in `HealthController` (`src/health/health.controller.ts`) returns `{ status: 'ok' }`; dependency health probes (Redis/DB) are deferred to Module 5.
8. **Tracing:** Request correlation propagates `x-request-id` (or generated UUID) across `resolveRequestId`, `PinoLogger`, and `AllExceptionsFilter` (`src/common/utils/request-id.util.ts`); distributed OpenTelemetry spans are omitted.

---

## 6. Architecture Decision Records (ADRs)

- **D1 — Integer Santim Monetary Storage**
  - *Context:* Floating-point ETB decimals cause rounding drift across line items, receipts, and payment reconciliation.
  - *Decision:* Store and compute all currency fields (`priceSantim`, `unitPriceSantim`, `lineTotalSantim`, `totalSantim`) strictly as integers in santim (`1 ETB = 100 santim`), validated via `IsSantimConstraint`.
  - *Consequence:* Eliminates rounding bugs and matches payment-gateway minor units, at the cost of requiring `formatEtb()` formatting at presentation/email boundaries.
  - *Status:* Accepted.

- **D2 — Return 404 Instead of 403 on Stranger Resource Reads**
  - *Context:* Sequential numeric order IDs expose existence of other customers' orders if `GET /orders/:id` returns `403 Forbidden`.
  - *Decision:* `OrdersService.findOne` and `SupportMessagesService.findOne` throw `404` when a customer requests a record owned by another user (`DELETE /orders/:id` retains `403` on unauthorized mutations).
  - *Consequence:* Prevents resource-ID enumeration attacks (`04 Security` 1..50 probe), while slightly complicating support debugging between missing vs unauthorized IDs.
  - *Status:* Accepted.

- **D3 — Persistence Behind Repository Interfaces**
  - *Context:* Module 4 runs in-memory while Module 5 introduces a relational database (PostgreSQL).
  - *Decision:* Inject domain repositories via Symbol tokens (`USER_REPOSITORY`, `RESTAURANT_REPOSITORY`, `DISH_REPOSITORY`, `ORDER_REPOSITORY`, `SUPPORT_MESSAGE_REPOSITORY`) backed by `InMemory*Repository` implementations.
  - *Consequence:* Allows swapping in database adapters without altering services or business invariants, at the cost of extra DI boilerplate and interface maintenance.
  - *Status:* Accepted.

- **D4 — Non-Blocking Notification Dispatch with Planned Retry**
  - *Context:* Slow or failing SMTP providers must not block `POST /api/v1/orders` or fail checkout after an order is persisted.
  - *Decision:* `NotificationsService` dispatches `mailer.send(...)` asynchronously out of the request path with idempotency keys (`order-confirmed:${id}`), catching errors via Pino while targeting queue-based retries.
  - *Consequence:* Keeps order creation latency low and resilient to mailer outages, though without a Redis retry queue yet a transient failure leaves the idempotency key marked sent.
  - *Status:* Proposed (partially implemented; retry queue deferred).

- **D5 — Exclude Third-Party Payment Gateways from Module 4**
  - *Context:* Live TeleBirr/Chapa integrations require external sandbox credentials, webhook signature verification, and durable transaction logs.
  - *Decision:* Scaffold `PaymentsModule` as an empty module and reserve `PaymentDeclinedError` (`402`) in the exception filter while keeping payment callbacks out of Module 4 scope.
  - *Consequence:* Keeps Module 4 deterministic and testable offline via Newman/Jest, while deferring real checkout settlement and webhook verification to Module 5+.
  - *Status:* Accepted.

---

## 7. Known Divergences

| This document says | The code does | `GAPS.md` Ref | Target Date |
| --- | --- | --- | --- |
| Entities (`User`, `Restaurant`, `Dish`, `Order`, `OrderLine`, `SupportMessage`) persist in a relational DB (`Order.courierId` populated). | Repositories use in-memory `Map` stores hydrated from `./tmp/seed-state.json`; `Order.courierId` is implemented in memory (`seed.ts`, `OrdersService`). | Gap 1 | Module 5 (DB wiring) |
| ~~Order status transitions enforce per-role ownership (`restaurant` accepts/refuses, `courier` collects/delivers, couriers only read assigned orders, cross-tenant dish edits return `404`).~~ | ~~Resolved (Day 72–73): `TRANSITIONS` table, `DishPolicyGuard` cross-tenant `404`, explicit `@Roles()` across order endpoints, and courier/restaurant `OrdersService` scoping enforced (`authz-matrix.sh` 45/45, `attack.sh` 13/13).~~ | ~~Gap 4~~ | Resolved (Day 72–73) |
| ~~Order creation snapshots `unitPriceSantim`, collection routes return `Page<T>`, and `priceSantim` stays integer-only.~~ | ~~Resolved (Day 72): `OrdersService.create` snapshots `unitPriceSantim` via `DishesService.findManyIn`, all collection endpoints return `Page<T>`, and `priceSantim` uses integers only.~~ | ~~Gap 4~~ | Resolved (Day 72) |
| ~~Services decouple status/dish updates from WS gateways and queues via `EventEmitter2` (`order.status.changed`, `dish.updated`).~~ | ~~Resolved (Day 73): `OrdersService` & `DishesService` emit domain events; `OrdersGateway` (`order:${id}`), `RestaurantsGateway` (`restaurant:${id}`), and `NotificationsListener` (`order-status` queue) subscribe via `@OnEvent`.~~ | Gap 3 | Resolved (Day 73; Redis worker Module 5) |
| Rate limiting, BullMQ background workers, and refresh tokens use shared Redis state (`REDIS_URL`) with per-device revocation. | `ThrottlerModule` and `LoginRateLimiterService` use process-local `Map` counters; `NotificationsListener` gracefully logs if Redis is offline; `POST /auth/logout` clears single `refreshTokenHash` globally (no `/auth/refresh`). | Gap 2, Gap 3 | Module 5 (Redis + Auth rotation) |
| `PaymentsModule` and `PATCH /restaurants/:id` exist alongside documented `/api/v1` standards. | `PaymentsModule` is intentionally scaffolded offline and `PATCH /restaurants/:id` deferred; upload routes (`UPLOAD_DIR`) omitted to control scope. | Gap 4, Gap 5 | Module 5–6 |

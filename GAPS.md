# Known Gaps & Deferred Work (`GAPS.md`)

The following 5 prioritized gaps reflect intentional scope boundaries and honest architectural trade-offs in the Module 4 Day 73 build:

1. **Gap 1 — In-memory repositories instead of a relational database (deferred to Module 5):**
   Domain state for users, restaurants, dishes, orders (now including `courierId`), and support messages lives in `Map`-backed in-memory repositories hydrated from `./tmp/seed-state.json`. Runtime mutations reset on restart, and concurrent order creation vs dish edits operate without DB row locks. **Justification:** Keeps Module 4 builds, automated test suites (`jest`, `newman`, `authz-matrix.sh`, `attack.sh`), and clean-clone validation deterministic without requiring PostgreSQL provisioning yet.

2. **Gap 2 — Single global refresh hash per user & omitted `POST /auth/refresh` rotation (deferred to Module 5):**
   `POST /api/v1/auth/logout` clears `user.refreshTokenHash` to `null`, revoking refresh state globally across all devices, while multi-device refresh token rotation (`POST /auth/refresh`) is omitted from Module 4. **Justification:** Prevents leaked or stale per-device tokens from bypassing revocation until durable session/token-family tables exist in Module 5.

3. **Gap 3 — Offline-resilient BullMQ enqueueing without live Redis worker execution or distributed rate limits:**
   `OrdersService` and `DishesService` publish events via `EventEmitter2` (`order.status.changed`, `dish.updated`) to `OrdersGateway`, `RestaurantsGateway`, and `NotificationsListener` (which enqueues deterministic `order-status:${orderId}:${to}` jobs onto the BullMQ `order-status` queue). When Redis is unavailable locally, `NotificationsListener` logs a warning and skips failing the request, while `ThrottlerModule` and `LoginRateLimiterService` use process-local memory. **Justification:** Preserves strict event-driven decoupling and non-blocking HTTP latency while deferring persistent Redis workers (`@Processor`), WS handshake JWT verification, and Redis throttler storage to infrastructure deployment in Module 5.

4. **Gap 4 — Omitted file upload endpoints (`UPLOAD_DIR`) & orphan-sweep load testing:**
   `UPLOAD_DIR` is validated by Joi at startup, but multipart media upload routes and >50-file orphan cleanup stress tests are intentionally omitted from Module 4. **Justification:** Controlled Day 73 scope to eliminate unauthenticated or half-wired upload endpoints and restrict the public attack surface to audited JSON APIs.

5. **Gap 5 — Deferred payment gateway settlement (`PaymentsModule`) & `PATCH /restaurants/:id`:**
   `PaymentsModule` remains an empty scaffold (with `PaymentDeclinedError` / `402` mapped in `AllExceptionsFilter`), and `PATCH /restaurants/:id` is not exposed yet. **Justification:** Live TeleBirr/Chapa webhook verification, merchant payouts, and DB-backed integration test suites belong in Module 5/6 once persistent transaction ledgers are available.

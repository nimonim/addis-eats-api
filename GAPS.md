# Known Gaps & Deferred Work (`GAPS.md`)

The following 5 prioritized gaps reflect honest architectural trade-offs in the current Module 4 capstone build:

1. **Gap 1 — In-memory repositories (no durable database yet):**
   Domain state for users, restaurants, dishes, orders, and support messages is stored in `Map`-backed in-memory repositories hydrated from `./tmp/seed-state.json` on startup. Runtime mutations are lost when the process restarts until Module 5 database persistence (e.g. PostgreSQL + Prisma/TypeORM) is wired in.

2. **Gap 2 — Per-device refresh token revocation only:**
   `AuthService` issues stateless HMAC-SHA256 access and refresh JWTs without a shared server-side token family store. Global "log out of all devices" revocation is not yet implemented.

3. **Gap 3 — Orphan file sweep untested under heavy load (>50 files):**
   `UPLOAD_DIR` is validated at startup and mail previews write into `./tmp/mail/`, but scheduled orphan-file cleanup has not been stress-tested with more than 50 concurrent or stale files.

4. **Gap 4 — Integration testing gap across persisted adapters:**
   Policy unit specs (`npm run test`), in-memory Supertest e2e specs (`npm run test:e2e`), and the 5-iteration Postman/Newman suite (`npm run test:api`) pass, while full database-backed integration tests remain scheduled for Module 6.

5. **Gap 5 — In-memory rate limiting counters:**
   Both `ThrottlerModule` and `LoginRateLimiterService` store request/failure counters in process memory. A shared Redis throttler storage adapter using `REDIS_URL` is not yet wired for multi-instance horizontal scaling.

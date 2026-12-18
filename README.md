# Addis Eats API

Addis Eats API is a modular NestJS backend for food delivery in Addis Ababa. It implements strict TypeScript typing (zero `any`), integer monetary math in **santim** (`1 ETB = 100 santim`), Ethiopian TeleBirr phone validation, JWT + RBAC authentication, structured Pino JSON logging with sensitive-field redaction, non-blocking Handlebars email notifications, async support-ticket categorization, and automated Newman/Postman verification.

## Requirements

- **Node.js**: v20+ (verified on Node 24) and npm v10+
- **Docker**: Docker Desktop / Docker Engine with `docker compose` for running Redis (`redis:7-alpine`)

## Getting Started

1. **Copy the environment template and configure values:**

   ```bash
   cp .env.example .env
   ```

   Ensure `JWT_ACCESS_SECRET` (at least 32 characters), `WEB_ORIGIN`, and `REDIS_URL` are set in `.env`.

2. **Start Redis via Docker Compose:**

   ```bash
   docker compose up -d
   ```

3. **Install dependencies, seed the database snapshot, build, and start the API:**

   ```bash
   npm install
   npm run seed
   npm run build
   npm run start:dev
   ```

   To run in production mode (disables `/docs`, emits single-line JSON logs, switches mailer to `SmtpMailerService`):

   ```powershell
   # PowerShell
   $env:NODE_ENV="production"
   npm run start:prod
   ```

   ```bash
   # Bash / macOS / Linux
   NODE_ENV=production npm run start:prod
   ```

## Accounts

Running `npm run seed` idempotently seeds the following 5 accounts across 4 roles (plus 2 restaurants, 6 Amharic-named dishes, 4 orders across `PENDING`/`PREPARING`/`ON_THE_WAY`/`DELIVERED`, and 1 unclassified support message):

| Email | Role | Default Password |
| --- | --- | --- |
| `almaz@example.et` | `customer` | `CustomerPass123!` |
| `dawit@example.et` | `customer` | `CustomerPass123!` |
| `kebede@example.et` | `courier` | `StaffPass123!` |
| `yod@example.et` | `restaurant` (`restaurantId: 1`) | `StaffPass123!` |
| `staff@addiseats.et` | `staff` | `StaffPass123!` |

*(Passwords can be overridden before seeding via `CUSTOMER_PASSWORD` and `STAFF_PASSWORD` environment variables.)*

## Testing

- **Typecheck & Unit Tests:**

  ```bash
  npm run typecheck
  npm run test
  ```

- **End-to-End Integration Tests (Jest + Supertest):**

  ```bash
  npm run test:e2e
  ```

- **Postman / Newman API Suite (with `NODE_ENV=production` server running on port 3000):**

  ```powershell
  # PowerShell
  $env:CUSTOMER_PASSWORD="CustomerPass123!"
  $env:STAFF_PASSWORD="StaffPass123!"
  npm run test:api
  ```

  ```bash
  # Bash / macOS / Linux
  CUSTOMER_PASSWORD="CustomerPass123!" STAFF_PASSWORD="StaffPass123!" npm run test:api
  ```

  Outputs CLI results and writes the HTML report to `reports/newman-report.html`.

## API Documentation

- **Swagger UI (non-production):** `http://localhost:3000/docs` (also available at `http://localhost:3000/api/docs`)
- **OpenAPI JSON Export:**

  ```powershell
  # PowerShell
  $env:EXPORT_OPENAPI="1"; node dist/main
  ```

## Architecture

- **Global Request Pipeline (`src/app.module.ts`)** in strict execution order:
  1. `ThrottlerGuard` (flood protection before auth)
  2. `JwtAuthGuard` (Bearer JWT verification & `@Public()` bypass)
  3. `RolesGuard` (RBAC `@Roles(...)` enforcement)
  4. `LoggingInterceptor` (request timing via `PinoLogger`)
  5. `TimeoutInterceptor` (RxJS timeout limit via `REQUEST_TIMEOUT_MS`)
  6. `AllExceptionsFilter` (uniform 5-field error contract `{ statusCode, message, path, timestamp, requestId }`)
  7. `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`)
- **Module Graph**:
  - `ConfigModule` (`Joi` startup validation) & `ThrottlerModule` & `LoggerModule` (Pino)
  - `UsersModule` -> `AuthModule` (`register`, `login`, brute-force `LoginRateLimiterService`)
  - `MailModule` (`ConsoleMailerService` / `SmtpMailerService`, Handlebars templates) -> `NotificationsModule` (idempotent, non-blocking email dispatch)
  - `RestaurantsModule` & `DishesModule` -> `OrdersModule` (404 -> 409 -> 422 -> server-side santim calculation, state machine)
  - `SupportMessagesModule` (async background categorization) & `HealthModule` & `PaymentsModule`

## Decisions & Known Gaps

- All monetary values are stored and computed strictly as integers in santim (`calculateLineTotalSantim`, `calculateOrderTotalSantim`, `formatEtb`).
- Order totals and notification recipient emails are always resolved server-side and never accepted from client DTOs.
- Remaining architectural trade-offs and deferred items are tracked in [`GAPS.md`](./GAPS.md).

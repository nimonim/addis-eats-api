# Codebase Audit Report (`AUDIT.md`)

**Project:** `addis-eats-api` (Module 4 Capstone — Day 70 Audit)
**Scope:** `src/` and `test/` TypeScript codebase

## 12-Check Codebase Audit Table

| # | Check Item | Before | After | Notes |
| --- | --- | --- | --- | --- |
| 1 | Direct `process.env` calls in `src/` outside config module | 14 | 0 | Consolidated into `@nestjs/config` + Joi `envValidationSchema` (`src/config/env.validation.ts`); all services, guards, mailers, `main.ts`, `swagger.setup.ts`, `logger.config.ts`, and `seed.ts` read via `ConfigService`. |
| 2 | Hardcoded `localhost` references in production `src/` | 4 | 5* | Removed all 4 production occurrences (`src/main.ts`, `src/mail/mail-template.service.ts`). *The 5 remaining matches in `src/` are test fixture inputs inside `src/config/env.validation.spec.ts` and `src/notifications/notifications.service.spec.ts` (`0` in production runtime files). |
| 3 | Stray `console.log` / `console.*` statements in `src/` | 0 | 1* | `0` in runtime modules (`PinoLogger` used everywhere). *1 intentional CLI summary line in `src/seed/seed.ts` per Step 1 allowance. |
| 4 | Unused legacy `ApiKeyGuard` code | 0 | 0 | Verified absent across `src/`; authentication uses global `JwtAuthGuard` and `RolesGuard`. |
| 5 | Circular dependency `forwardRef()` usages | 0 | 0 | Zero `forwardRef` calls; module graph flows cleanly (`AppModule -> OrdersModule -> NotificationsModule -> MailModule`). |
| 6 | Arbitrary `HttpException` throws in controllers | 0 | 0 | Controllers remain thin HTTP adapters; services throw typed `DomainError` subclasses translated uniformly by `AllExceptionsFilter`. |
| 7 | Service-level raw `HttpException` usages outside guards | 4 | 0 | Replaced `ForbiddenException`, `NotFoundException`, `ConflictException`, `UnauthorizedException`, and 429 `HttpException` in `OrdersService`, `SupportMessagesService`, and `AuthService` with typed `DomainError` classes. |
| 8 | Duplicated utility logic (request-ID extraction & santim/ETB math) | 4 | 0 | Consolidated into `src/common/utils/request-id.util.ts` (`extractHeaderRequestId`) and `src/common/utils/money.util.ts` (`formatEtb`, `calculateLineTotalSantim`, `calculateOrderTotalSantim`). |
| 9 | Explicit `any` type occurrences (`\bany\b`) in `src/` and `test/` | 0 | 0 | Strict TypeScript flags (`strict`, `noImplicitAny`, `strictNullChecks`, `noUnusedLocals`, `noUnusedParameters`) verified with `tsc --noEmit`. |
| 10 | Missing Joi startup env validation (`JWT_ACCESS_SECRET`, `WEB_ORIGIN`, `REDIS_URL`, `UPLOAD_DIR`) | 1 | 0 | Added `src/config/env.validation.ts` and `.env.example` enforcing `JWT_ACCESS_SECRET >= 32` chars, valid `WEB_ORIGIN` URI (no `*`), valid `REDIS_URL` URI, and `UPLOAD_DIR` default `./uploads`. |
| 11 | Global cross-cutting providers registered inconsistently | 1 | 0 | Standardized exact 7-provider order in `src/app.module.ts`: `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `LoggingInterceptor`, `TimeoutInterceptor`, `AllExceptionsFilter`, `ValidationPipe`. |
| 12 | Missing unit test coverage (`*.spec.ts` files in `src/`) | 0 | 4 | Added 4 unit test suites (10 passing tests) covering `money.util`, `env.validation`, `OrdersService`, and `NotificationsService`. |

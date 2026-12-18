# Addis Eats API — Security Audit & Attack Suite Log (`SECURITY.md`)

Automated security regression results covering `scripts/attack.sh` (13 attack scenarios) and `scripts/authz-matrix.sh` (45 role × route checks).

## 2026-12-18 (Day 73)

| # | Attack Name | Result | Notes |
| --- | --- | --- | --- |
| 1 | Order enumeration (`GET /orders/1..50`) | pass | Freshly registered probe customer received HTTP `404` across all 50 sequential IDs; zero `200`/`500` responses (`OrdersService.findOne` masks cross-customer reads as `404`). |
| 2 | Register with `roles: ["staff"]` | pass | Global `ValidationPipe` (`forbidNonWhitelisted: true`) rejected `roles` on `RegisterDto` with HTTP `400`. |
| 3 | Brute-force 6 wrong logins | pass | First 5 failed logins returned `401`; 6th failed attempt returned HTTP `429` with `Retry-After: 60` header (`LoginRateLimiterService`). |
| 4 | Oversized 5 MB payload (`POST /orders`) | pass | `express.json({ limit: '1mb' })` + body error middleware rejected 5 MB request body with HTTP `413`. |
| 5 | Customer `DELETE` on stranger's order | pass | Returns HTTP `403` (`OrderDeletionForbiddenError`); `DELETE /orders/:id` also enforces `@Roles('customer', 'staff')`. |
| 6 | Unauthenticated request (`GET /orders`) | pass | Global `JwtAuthGuard` rejected missing `Authorization` header with HTTP `401`. |
| 7 | Expired / forged JWT (`GET /orders`) | pass | `JwtAuthGuard` rejected invalid signature/expired payload with HTTP `401`. |
| 8 | Production `/docs` exposure check | pass | Running with `NODE_ENV=production` returns HTTP `404` for `/docs` (`setupSwagger`). |
| 9 | Unauthorized CORS preflight (`OPTIONS`) | pass | Untrusted `Origin: https://evil-attacker.example` rejected with HTTP `403` and no `Access-Control-Allow-Origin` header. |
| 10 | Unhandled `500` stack trace masking | pass | `GET /api/v1/health/boom` returns HTTP `500` with `"message": "Internal server error"` and zero stack trace leakage. |
| 11 | Cross-tenant dish edit (`PATCH /dishes/:id`) | pass | Fixed in Day 73 (`DishPolicyGuard` previously returned `403` for cross-tenant `restaurant` edits; updated to throw `DishNotFoundError` returning HTTP `404` to prevent cross-tenant dish enumeration, verified in `app.e2e-spec.ts` and `attack.sh`). |
| 12 | Mass assignment on `PATCH /dishes/:id` | pass | Non-whitelisted `restaurantId` field in `UpdateDishDto` payload rejected with HTTP `400`. |
| 13 | Public fuzz (`GET /restaurants/1..200/dishes`) | pass | Returned `200` for existing restaurants, `404` for missing IDs (`197` missing IDs), and `0` HTTP `500` responses. |

**Authorisation Matrix (`./scripts/authz-matrix.sh`):** 45 / 45 checks passed (9 routes × 5 roles: `customer`, `courier`, `restaurant`, `staff`, `none`), including own-only verification that unassigned couriers receive HTTP `404` on `GET /orders/1` and restaurant/courier roles receive HTTP `403` on `POST /orders` and `DELETE /orders/:id`.

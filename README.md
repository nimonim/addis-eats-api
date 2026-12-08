# Addis Eats API

NestJS REST API for food delivery in Addis Ababa built with strict TypeScript (`0` uses of `any`), structured Pino logging, OpenAPI/Swagger documentation, JWT + RBAC security, async background processing, and Newman API automation.

## Prerequisites

- Node.js 20+ (verified on Node 24)
- npm 10+

## Installation

```bash
npm install
```

## Seeding Test Users

Create the customer (`almaz@example.et`) and staff (`staff@addiseats.et`) accounts before running the API test suite:

```bash
# PowerShell (optional custom passwords)
$env:CUSTOMER_PASSWORD="CustomerPass123!"
$env:STAFF_PASSWORD="StaffPass123!"
npm run seed:users
```

```bash
# Bash / macOS / Linux
CUSTOMER_PASSWORD="CustomerPass123!" STAFF_PASSWORD="StaffPass123!" npm run seed:users
```

## Starting the API Server

Build and start the server in production mode (required for security checks such as `/docs` returning `404` and single-line JSON Pino logs):

```bash
npm run build
```

PowerShell:
```powershell
$env:NODE_ENV="production"
npm run start:prod
```

Bash / macOS / Linux:
```bash
NODE_ENV=production npm run start:prod
```

For local development with Swagger UI enabled at `http://localhost:3000/docs` and `http://localhost:3000/api/docs`:
```bash
npm run start:dev
```

## Running the Automated Newman API Suite

1. Copy `postman/local.example.json` to `postman/local.postman_environment.json` if it does not already exist (never commit real secrets; `postman/*.postman_environment.json` is gitignored).
2. With the server running on `http://localhost:3000`, execute:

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

This runs `postman/addis-eats.postman_collection.json` across all 5 batch iterations in `postman/orders-data.json` and writes the HTML report to `reports/newman-report.html`.

## Unit & End-to-End Tests

```bash
npm run typecheck
npm run test:e2e
```

## Export OpenAPI Specification

```bash
# PowerShell
$env:EXPORT_OPENAPI="1"; node dist/main
```

```bash
# Bash / macOS / Linux
EXPORT_OPENAPI=1 node dist/main
```

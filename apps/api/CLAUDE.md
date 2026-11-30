# API (`@glooby/api`)

Hono on Node. Read the root `CLAUDE.md` first.

## Commands

- `pnpm --filter @glooby/api dev` — run the API with reload on http://localhost:3000 (reference at `/docs`)
- `pnpm --filter @glooby/api test` — Vitest with coverage

## Layout

- `src/app.ts` — `createApp()` assembles middleware, API docs and module routes, and exports `AppType`
  for the mobile RPC client.
- `src/server.ts` — process entry point: configuration, logger, HTTP server, shutdown. The only file
  that reads `process`.
- `src/platform/` — cross-cutting concerns (configuration, router, errors, logging, rate limiting).
  No business rules.
- `src/modules/<domain>/` — `<domain>.routes.ts → <domain>.service.ts → <domain>.repository.ts`;
  dependency-cruiser enforces the direction.
- `test/` — test helpers, and integration tests from batch 3.

## Rules

- Build every router with `createRouter()` and every route with `createRoute()` from
  `@hono/zod-openapi`. The Zod schemas give validation, RPC types and the OpenAPI document at once;
  never write OpenAPI by hand.
- Chain module routes in `createApp()` (`app.route(...).route(...)`) so `AppType` keeps their types.
- Schemas the mobile app also uses live in `@glooby/contracts`; schemas only the API uses stay in
  their module.
- Read configuration only through `loadConfig()`. Each variable gets a development default or a clear
  validation error.
- Changes stay additive: never remove or rename a response field that a released app may read.
- Tests are colocated `*.test.ts` files and go through HTTP with `app.request()`. Services are
  unit-tested without HTTP.

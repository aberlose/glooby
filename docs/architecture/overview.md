# Architecture overview

Living document: update it in the same PR as any change to the system's shape.

## System map

```
Mobile app (Expo) ──HTTPS + JWT──▶ API (Hono, Fly.io) ──▶ Postgres (Supabase)
       │                               ├──▶ LLM provider (later)
       └── sign-in ──▶ Supabase Auth   └──▶ external book catalog (later)
```

## Principles

- All business logic lives in the API; the app handles display, navigation and UI state. (ADR 0001)
- The app and the API share `@glooby/contracts`; the app types its API calls from the API's `AppType`. (ADR 0004)
- The API never breaks released app versions: additive changes only, new route version for breaking changes.

## Module boundaries

Enforced by dependency-cruiser (`packages/config/dependency-rules/index.cjs`):

- `packages/*` never depend on `apps/*`; apps never import each other's runtime code.
- `apps/mobile` may import types only from `apps/api`.
- `packages/contracts` depends only on `zod`.
- API modules: `routes → service → repository`; modules talk to each other through services only.

## Current state

| Part                            | Status                    |
| ------------------------------- | ------------------------- |
| Workspace, shared config, CI v1 | Batch 1                   |
| API platform, contracts         | Not started (batch 2)     |
| Database, auth                  | Not started (batch 3)     |
| Mobile app                      | Not started (batches 4–5) |
| Delivery pipelines              | Not started (batches 7–8) |

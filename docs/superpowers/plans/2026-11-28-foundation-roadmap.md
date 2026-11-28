# Glooby Foundation — Roadmap

> **For agentic workers:** this file is the index of the foundation work. Each batch has its own detailed plan in this folder, written and approved by the owner just before the batch starts. Never start a batch whose plan file does not exist or has not been approved.

**Spec:** `docs/superpowers/specs/2026-11-28-foundation-design.md`

## Why one plan per batch

The spec (section 12.4) splits the foundation into PR-sized batches, and the workflow (section 8) requires the owner to approve every plan and every PR. A batch's detailed plan pins exact files, code and commands. Writing all of them up front would freeze details (library APIs, generated file layouts) that only become known once the previous batch exists. So each plan is written against the real state of the repo when its batch starts.

## Batches

| # | Batch | Delivers | Depends on | Spec sections |
|---|---|---|---|---|
| 1 | **Repo bootstrap & tooling** | GitHub repo + `main` protection, pnpm/Turborepo workspace, `@glooby/config` (TypeScript, ESLint, Prettier), dependency-cruiser rules, Lefthook + commitlint, root `CLAUDE.md`, `.claude/settings.json` + edit hook, README, brand platform, ADRs 0001–0006, architecture overview v1, PR template, Dependabot, CI v1 (format, lint, typecheck, dependency rules, secret scan), one issue per batch | — | 6, 7, 8.4, 8.5, 9.1, 9.3 |
| 2 | **Contracts & API platform** | `@glooby/contracts` (error codes, health schema), `apps/api` Hono app with validated config, RFC 9457 errors, pino + request IDs, CORS, security headers, rate limiting, `GET /health`, OpenAPI + Scalar, Vitest unit tests, `apps/api/CLAUDE.md`; CI runs tests | 1 | 3.1, 5 |
| 3 | **Database & authentication** | Supabase CLI local stack + seed, Drizzle schema + first migration (`profiles`), JWKS auth middleware, `GET /me` (creates the profile on first call), integration tests against real Postgres, `GLOSSARY.md` (first terms), Dockerfile; CI: Postgres service container, migration + drift checks, Docker build | 2 | 5, 9.2, 9.3 |
| 4 | **Mobile shell** | `apps/mobile` Expo app: Expo Router, NativeWind + React Native Reusables, design system with placeholder tokens (light/dark), i18n en/fr, `app.config.ts` variants, Jest + RNTL, `apps/mobile/CLAUDE.md`; CI: tests, `expo export`, `expo-doctor` | 1 | 4, 6, 10.2 |
| 5 | **Mobile ↔ API vertical slice** | Email sign-in (Supabase Auth, OTP code), session in secure store, Hono RPC client + TanStack Query + MMKV persistence, "Hello, {name}" screen from `/me`, sign-out, Sentry in app and API | 3, 4 | 3.1, 4, 10.7 |
| 6 | **End-to-end tests** | Maestro flow (launch + sign in) running against the local stack, nightly GitHub Actions workflow on an Android emulator | 5 | 9.2, 9.3 |
| 7 | **Staging & API delivery** | Supabase staging project, Fly.io staging app (Paris, auto-stop), GHCR image, deploy workflow (build → migrate → deploy → smoke test), production workflow behind the `production` environment (dry-run against staging), uptime check, `docs/guides/secrets.md` | 3 | 10.2–10.4, 10.7 |
| 8 | **Mobile delivery** | EAS project, staging channel, fingerprint-based OTA-vs-build workflow, Android internal distribution link, release-please, disabled store release workflow, `docs/guides/releasing.md` with store checklist | 5, 7 | 10.5, 10.6, 10.8 |
| 9 | **Rehearsal** | The full workflow of spec section 8 run on the "About" screen micro-feature; workflow docs (`docs/guides/adding-a-feature.md`, `CLAUDE.md` files) adjusted from what was learned; definition of done (spec 12.3) verified point by point | 1–8 | 8, 12.3 |

Batches 2 and 4 are independent and may run in either order. Batch 7 can start as soon as batch 3 is merged.

## Rule for every batch

- One GitHub issue, one branch `feat/<issue>-<slug>` (or `chore/…`), one PR.
- Docs that describe what the batch changes are updated in the same PR (spec section 7).
- `docs/guides/local-setup.md` is extended by every batch that changes the local setup.
- A batch is done when its PR is merged by the owner with CI green.

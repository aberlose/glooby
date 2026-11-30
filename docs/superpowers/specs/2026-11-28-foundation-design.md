# Glooby — Foundation & AI Workflow Design

- **Date:** 2026-11-28
- **Status:** Approved by the owner on 2026-11-28
- **Amended by:** [ADR 0007](../../adr/0007-public-repository.md) — the repository is public, which changes the cost notes of section 9.3 (unlimited CI minutes; CodeQL available for free)
- **Scope:** Sub-project 1 of Glooby — the technical foundation and the AI-driven development workflow. No product feature is built here.

---

## 1. Context

Glooby is a mobile app (iOS + Android) to track books (_want to read_, _reading_, _read_), build collections shared with friends, and follow a feed of what friends are reading. Recommendations and AI-powered features are planned later.

The owner develops alone, with an AI-first workflow (Claude Code + Superpowers + a selection of Matt Pocock skills). The code must be production-grade, very clean and well documented.

The project is split into sub-projects, each with its own spec → plan → implementation cycle:

1. **Foundation & AI workflow** (this document)
2. **Product**: brand identity (visual), functional scope, UI design, first features
3. Later: recommendations, AI features, public store release

### 1.1 Goals

- A walking skeleton that crosses the whole chain (app → API → database, local → CI → staging) so that product features only have to plug in.
- A repeatable, documented AI workflow with human checkpoints and machine-enforced quality gates.
- Low operating effort (the owner is not an ops specialist) and a low budget until the app has real users.

### 1.2 Constraints

| Constraint                             | Consequence                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| Solo developer, AI-first               | Rules must be machine-enforced and written where agents read them              |
| No ops expertise                       | Managed services only; deployments driven by CI                                |
| Budget-sensitive                       | Free tiers in phase 1; paid production only when real testers' data exists     |
| Public app on both stores (eventually) | Store requirements (account deletion, Sign in with Apple, privacy) anticipated |
| UI in English and French from day one  | i18n built into the skeleton                                                   |
| All code, docs, commits in English     | Applies to every file in the repo                                              |
| GitHub                                 | Repo, PRs, Actions, environments                                               |

---

## 2. Brand platform (input from the brand workshop)

Recorded here as an input; it will live in `docs/product/brand.md` and drive sub-project 2.

|                  |                                                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| **Audience**     | Occasional, social readers and small groups of people who know each other (friends, family, small book clubs)                      |
| **Positioning**  | _A private, beautiful space to share your reading life with the people you love._ Primary: "between us". Strong secondary: beauty. |
| **Personality**  | Playful, curious, modern. Casual, friendly tone.                                                                                   |
| **Mascot**       | Glooby, a small round, squishy hybrid creature (part animal, part invented). Discreet presence: icon, empty states, celebrations.  |
| **Name**         | Glooby, pronounced "gloo-bee" in both languages. Code name and brand are the same: repo `glooby`, packages `@glooby/*`.            |
| **Owner action** | Run a TMview trademark search (classes 9, 41, 42, 45) before any store release or logo commission.                                 |

The brand name appears only in app configuration (display name, store listing) and translations. Code identifiers use `glooby` as a code name, so a rebrand would not require a refactor. The iOS bundle identifier and Android package name are fixed at the first store release.

---

## 3. Architecture

```
┌──────────────┐  HTTPS + JWT  ┌──────────────┐      ┌──────────────────────────┐
│  Mobile app  │ ────────────▶ │     API      │ ───▶ │ Postgres (Supabase)      │
│ Expo / RN    │               │ Hono on Node │      │ + pgvector (later)       │
└──────┬───────┘               └──────┬───────┘      └──────────────────────────┘
       │ sign-in only                 ├──▶ LLM provider (later)
       ▼                              └──▶ External book catalog (later)
  Supabase Auth
```

### 3.1 Principles

- **All business logic lives in the API.** The app handles display, navigation and UI state only.
- **The app never talks to the database directly.** It uses Supabase Auth only to obtain a session token. Supabase's auto-generated Data API is disabled or locked down so the database is reachable only by the API.
- **A shared contract.** Request and response schemas and error codes live in `@glooby/contracts`. A breaking API change fails the mobile type check before reaching production.
- **The API never breaks released app versions.** Mobile users stay on old versions for months. Changes are additive; a breaking change gets a new route version; a "minimum supported app version" endpoint lets the app show a force-update screen as a last resort.
- **Name by concept, never by tool.** Folders and modules are named after what they contain (`db/`, `migrations/`, `ui/`, `platform/`), never after a library.

### 3.2 Technology choices

| Layer            | Choice                                                      | Rejected alternatives                                                            |
| ---------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Mobile           | Expo (React Native), TypeScript                             | Flutter (second language), native (two apps)                                     |
| API              | Node LTS + Hono + `@hono/zod-openapi`                       | NestJS (heavy, decorator-based), Kotlin/Spring (two languages, JVM hosting cost) |
| Database         | Postgres managed by Supabase, accessed with Drizzle ORM     | Firebase (NoSQL, poor fit for relational social data)                            |
| Auth             | Supabase Auth (email first; Apple and Google sign-in later) | Custom auth                                                                      |
| API hosting      | Fly.io (Paris region), Docker image deployed by CI          | Railway (higher fixed cost, no auto-stop), VPS (too much ops)                    |
| Error monitoring | Sentry (app + API)                                          | —                                                                                |

---

## 4. Mobile app

| Need          | Choice                                                                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Platform      | Latest Expo SDK, New Architecture, TypeScript `strict`                                                                                                                                                                         |
| Navigation    | Expo Router (file-based, deep links for shared collections)                                                                                                                                                                    |
| UI            | NativeWind + React Native Reusables (shadcn-style, copied into the repo) + an in-house design system (tokens + primitives). Placeholder token values in the foundation; real identity in sub-project 2. Light and dark themes. |
| API access    | Hono RPC client (types inferred from the API, no codegen) + TanStack Query (cache, refetch, cursor pagination, loading/error states)                                                                                           |
| UI state      | Zustand, for small client-only state                                                                                                                                                                                           |
| Forms         | React Hook Form + Zod, reusing `@glooby/contracts` schemas                                                                                                                                                                     |
| Storage       | `expo-secure-store` for session tokens; MMKV to persist the TanStack Query cache (read-only offline use)                                                                                                                       |
| Lists, images | FlashList, `expo-image`                                                                                                                                                                                                        |
| i18n          | i18next + `expo-localization`; `en` and `fr` from day one; API error codes translated client-side                                                                                                                              |
| Tests         | Jest + React Native Testing Library; Maestro for end-to-end flows                                                                                                                                                              |
| Errors        | Sentry (Expo SDK)                                                                                                                                                                                                              |

**Code organization:** feature folders (`src/features/<feature>/` with screens, hooks, components). `app/` contains thin Expo Router route files that delegate to features. Shared building blocks go in `src/ui/` (design system) and `src/lib/` (API client, auth, i18n, storage setup).

---

## 5. API and data

| Need                                  | Choice                                                                                                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework                             | Hono with `@hono/zod-openapi`: each route declares Zod schemas, which provide validation, RPC types and OpenAPI at once                                                                          |
| API docs                              | Generated OpenAPI spec + Scalar UI (never hand-written)                                                                                                                                          |
| Data access                           | Drizzle ORM; `drizzle-kit` writes SQL migrations to `apps/api/migrations/` (committed and reviewed in PRs)                                                                                       |
| Local database                        | Supabase CLI (Docker): local Postgres + Auth matching production                                                                                                                                 |
| Authentication                        | Middleware verifies the Supabase JWT against Supabase's public signing keys (JWKS) with `jose` and exposes `userId` to handlers                                                                  |
| Authorization                         | Explicit rules in service code (for example "only the owner or an invited friend can read this collection"), covered by tests. Defense in depth: direct client access to the database is closed. |
| Errors                                | RFC 9457 Problem Details with stable machine-readable error codes                                                                                                                                |
| Configuration                         | Environment variables validated with Zod at startup (fail fast)                                                                                                                                  |
| Logging                               | pino (structured JSON), request ID per request, Sentry                                                                                                                                           |
| Public-API hardening                  | Rate limiting, strict CORS, security headers                                                                                                                                                     |
| Pagination                            | Cursor-based                                                                                                                                                                                     |
| Background jobs (reserved, not built) | pg-boss (Postgres-backed queue, no Redis)                                                                                                                                                        |

**Module structure:** one folder per domain under `src/modules/` (`library`, `collections`, `social`, `feed` as features arrive). Each module has three layers with one-way dependencies:

```
routes (HTTP, validation)  →  service (business rules)  →  repository (Drizzle / SQL)
```

Services are unit-testable without HTTP. Integration tests call the real routes against a real Postgres; the database is never mocked.

---

## 6. Repository structure

pnpm workspaces + Turborepo (task orchestration with caching). Node version pinned in `.node-version`; pnpm pinned through the `packageManager` field.

```
glooby/
├── apps/
│   ├── mobile/
│   │   ├── app/                 # Expo Router routes (thin)
│   │   ├── src/
│   │   │   ├── features/        # one folder per feature
│   │   │   ├── ui/              # design system: tokens + primitives
│   │   │   ├── lib/             # api client, auth, i18n, storage setup
│   │   │   └── locales/         # en.json, fr.json
│   │   ├── e2e/                 # Maestro flows
│   │   ├── app.config.ts        # variants: development / staging / production
│   │   └── CLAUDE.md
│   └── api/
│       ├── src/
│       │   ├── modules/         # domain modules (routes → service → repository)
│       │   ├── db/              # Drizzle schema + client
│       │   ├── platform/        # auth, errors, logging, config, rate limiting
│       │   └── app.ts           # assembles routes, exports AppType
│       ├── migrations/          # versioned SQL migrations
│       ├── test/                # integration tests + fixtures
│       ├── Dockerfile
│       └── CLAUDE.md
├── packages/
│   ├── contracts/               # Zod schemas, error codes, shared types (depends on zod only)
│   └── config/                  # shared tsconfig, ESLint, test configuration
├── supabase/                    # Supabase CLI config, seed data
├── docs/                        # see section 7
├── .github/                     # workflows, PR template, Dependabot
├── .claude/                     # settings.json: permissions, hooks
├── CLAUDE.md
├── GLOSSARY.md
├── README.md
├── package.json · pnpm-workspace.yaml · turbo.json · .node-version · lefthook.yml
```

**Dependency rules** (enforced by dependency-cruiser):

- `apps/*` may depend on `packages/*`; `packages/*` never depend on `apps/*`; apps never import each other's runtime code.
- `apps/mobile` may import from `apps/api` **types only** (`import type { AppType }`).
- `packages/contracts` depends only on `zod`.
- In the API: `routes → service → repository`, never backwards; modules talk to each other through their service's public interface.

**Agent instructions:** a short root `CLAUDE.md` (overview, commands, shared conventions, skill table, where docs live) plus `apps/mobile/CLAUDE.md` and `apps/api/CLAUDE.md` for layer-specific rules. Claude Code loads the nested files when it works in those folders.

---

## 7. Documentation system

Three families, each with its own lifecycle:

| Family               | Files                                                                                                | Rule                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Living reference** | `README.md`, `CLAUDE.md` files, `GLOSSARY.md`, `docs/architecture/`, `docs/guides/`, `docs/product/` | Updated in the same PR as the change it describes                         |
| **Decision records** | `docs/adr/NNNN-<slug>.md`                                                                            | Immutable. A changed decision gets a new ADR that supersedes the old one. |
| **Work artifacts**   | `docs/superpowers/specs/`, `docs/superpowers/plans/`                                                 | Snapshot of intent at the time of the work; not updated afterwards        |

```
docs/
├── product/
│   ├── brand.md                 # brand platform (section 2)
│   └── vision.md                # product vision & principles (written in sub-project 2)
├── architecture/
│   └── overview.md              # system map, module boundaries, data flow
├── adr/
├── guides/
│   ├── local-setup.md
│   ├── adding-a-feature.md      # the AI workflow of section 8, step by step
│   ├── releasing.md             # release flow + store prerequisites checklist
│   └── secrets.md
└── superpowers/
    ├── specs/                   # YYYY-MM-DD-<topic>-design.md
    └── plans/                   # YYYY-MM-DD-<topic>-plan.md
```

- **`GLOSSARY.md`** follows the Matt Pocock `domain-modeling` format: domain language only, no implementation details. Code, API and translations use its terms.
- **ADRs** are written only for decisions that are hard to reverse, surprising without context, and the result of a real trade-off. Initial ADRs, written in the foundation:
  - 0001: Dedicated API instead of a client-to-BaaS architecture
  - 0002: TypeScript for the API (vs Kotlin/Spring)
  - 0003: Supabase for managed Postgres and Auth
  - 0004: Hono RPC client instead of OpenAPI code generation
  - 0005: Trunk-based development with promotion to production
  - 0006: Fly.io for API hosting
- **API reference** is generated (OpenAPI + Scalar).
- **In code:** TSDoc on each module's public interface (what it exports), not on every function. Comments explain _why_, never _what_.
- **Keeping docs current:**
  - the PR template has a documentation checklist (glossary, ADR, architecture, guides: "updated" or "not affected");
  - the final code review checks code/doc consistency;
  - `CLAUDE.md` requires docs to be updated in the same PR.

---

## 8. AI development workflow

### 8.1 Autonomy level

**Level A (current):** the owner approves the spec, the plan, and every PR before merge.
**Level B (later, once A has proven itself):** the owner approves spec and plan; the agent delivers a single final PR per feature. The switch only changes how plan batches are grouped into PRs.

### 8.2 Feature lifecycle

```
 GitHub Issue (the need)
      │
      ▼
 1. FRAME      brainstorming ── (grilling) ── domain-modeling
      │        → spec in docs/superpowers/specs/          ✋ owner approves the spec
      ▼
 2. PLAN       writing-plans
      │        → plan split into PR-sized batches          ✋ owner approves the plan
      ▼
 3. ISOLATE    using-git-worktrees → branch feat/<issue>-<slug>
      ▼
 4. BUILD      subagent-driven-development + test-driven-development
      │        (codebase-design when a module interface is designed)
      │        each task: failing test → code → per-task subagent review
      ▼
 5. VERIFY     verification-before-completion (lint, types, tests run; evidence shown)
      ▼
 6. REVIEW     code-review (standards axis + spec-conformity axis)
      ▼
 7. PR         pr (PR body) + finishing-a-development-branch → CI
      │                                                    ✋ owner reviews and squash-merges
      ▼
   next batch → step 3
```

Each plan batch produces one cohesive PR of about 400 changed lines at most.

### 8.3 Task sizes

| Size         | Example            | Path                                                                    |
| ------------ | ------------------ | ----------------------------------------------------------------------- |
| Fix          | A bug, a typo      | `systematic-debugging` → failing test reproducing the bug → fix → PR ✋ |
| Small change | A filter, a field  | Short design approved in chat ✋ → TDD → PR ✋ (no spec or plan file)   |
| Feature      | Shared collections | Full lifecycle above                                                    |

### 8.4 Skill selection

One skill per role, recorded in the root `CLAUDE.md` so agents do not mix overlapping skills.

| Role                                              | Skill                                     | Not used (overlap)                         |
| ------------------------------------------------- | ----------------------------------------- | ------------------------------------------ |
| Framing, spec                                     | Superpowers `brainstorming`               | —                                          |
| Stress-testing an idea (optional, large features) | Matt Pocock `grilling`                    | —                                          |
| Domain language, ADRs                             | Matt Pocock `domain-modeling`             | —                                          |
| Planning                                          | Superpowers `writing-plans`               | —                                          |
| Execution                                         | Superpowers `subagent-driven-development` | `executing-plans` (only without subagents) |
| TDD                                               | Superpowers `test-driven-development`     | Matt Pocock `tdd`                          |
| Module design                                     | Matt Pocock `codebase-design`             | —                                          |
| Debugging                                         | Superpowers `systematic-debugging`        | Matt Pocock `diagnosing-bugs`              |
| Final review                                      | Matt Pocock `code-review`                 | Superpowers `requesting-code-review`       |
| Handling review feedback                          | Superpowers `receiving-code-review`       | —                                          |
| PR description                                    | Matt Pocock `pr`                          | —                                          |
| UI prototypes (sub-project 2)                     | Matt Pocock `prototype`                   | —                                          |
| Research in official docs                         | Matt Pocock `research`                    | —                                          |
| Guided manual steps (accounts, secrets)           | Matt Pocock `wizard`                      | —                                          |

### 8.5 Agent guardrails

- **Permissions** (`.claude/settings.json`):
  - allowed without prompting: install, test, lint, typecheck, build, local Supabase commands;
  - denied: pushing to `main`, reading `.env*` files, destructive git commands (`push --force`, `reset --hard`, `clean -f`, branch deletion).
- **Hooks:** after each file edit, format and lint the edited file and return the errors to the agent.
- **GitHub:** `main` is protected. Changes require a PR, green CI and the owner's approval; squash merge only.

### 8.6 Continuity between sessions

Context lives in files, not in the agent's memory:

- `CLAUDE.md` files and `GLOSSARY.md` for rules and vocabulary;
- the current spec and plan, whose checkboxes track progress;
- the GitHub issue for the need.

A new session resumes by reading the active plan.

---

## 9. Quality gates and CI

### 9.1 Local

| Gate              | Tool                                                                                        | When                             |
| ----------------- | ------------------------------------------------------------------------------------------- | -------------------------------- |
| Types             | TypeScript `strict` + `noUncheckedIndexedAccess`                                            | Editor, agent hook, pre-push, CI |
| Lint              | ESLint flat config: `typescript-eslint` strict type-checked, Expo config, React Hooks rules | Agent hook, pre-commit, CI       |
| Format            | Prettier                                                                                    | Agent hook, pre-commit, CI       |
| Module boundaries | dependency-cruiser (rules from section 6)                                                   | Pre-commit, CI                   |
| Commit messages   | Conventional Commits via commitlint                                                         | Commit                           |
| Git hooks         | Lefthook: lint and format staged files on commit; typecheck and fast tests on push          | Automatic                        |

Biome was rejected: it has no type-aware rules and is a weaker fit for the Expo ecosystem.

### 9.2 Test pyramid

| Level           | Tool                         | Scope                                       | Volume |
| --------------- | ---------------------------- | ------------------------------------------- | ------ |
| Unit            | Vitest (API), Jest (mobile)  | Business rules, pure functions              | Many   |
| Component       | React Native Testing Library | Screens and components, no simulator        | Medium |
| API integration | Vitest + real Postgres       | Routes through HTTP against a real database | Medium |
| End-to-end      | Maestro                      | Critical user journeys on the real app      | Few    |

There is no global coverage target. TDD drives coverage; coverage is reported in CI.

### 9.3 CI (GitHub Actions)

On every PR:

```
install (pnpm store cache + Turborepo cache)
├─ lint · format check · typecheck · dependency rules
├─ unit + component tests
├─ API integration tests against a Postgres + pgvector service container
├─ migrations: apply to an empty database + schema/migration drift check
├─ builds: API Docker image · mobile JS bundle (expo export) + expo-doctor
└─ security: secret scan (gitleaks) · dependency audit
```

- **Maestro E2E** runs nightly and before releases on an Android emulator (Linux runner). iOS E2E runs locally on the simulator before releases, because macOS runners cost about ten times more quota.
- **Dependabot** opens weekly grouped update PRs that go through the same CI and approval. Expo SDK upgrades are done by hand, as separate work.
- **Cost:** the free GitHub plan includes about 2,000 Linux CI minutes per month for a private repo. CodeQL is not free for private repos; gitleaks and Dependabot alerts replace it.

---

## 10. Environments and delivery

### 10.1 Branching model

Trunk-based. Short-lived feature branches merge into `main` through PRs. `main` is always deployable. Production is a promotion of the artifact already running in staging, never a rebuild.

### 10.2 Environments

|                 | Local                                       | Staging                                                                                  | Production (created in phase 2)                          |
| --------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| API             | Node on the owner's machine                 | Fly.io app `glooby-api-staging` (auto-stop when idle), deployed on every merge to `main` | Fly.io app `glooby-api`, deployed after owner approval   |
| Database + Auth | Supabase CLI (Docker) with seed data        | Supabase project `glooby-staging` (free plan)                                            | Supabase project `glooby-prod` (Pro plan, daily backups) |
| Mobile app      | Development build pointing to the local API | "Glooby β": separate app identifier, marked icon, installable next to the real app       | "Glooby"                                                 |

App variants are generated from a single `app.config.ts`. Only the identifier, name, icon and API URL change.

### 10.3 Secrets

- `.env.example` is committed; real `.env` files never are.
- Staging and production secrets live in GitHub Environments, EAS environment variables and Fly.io secrets.
- The mobile app contains public values only (API URL, Supabase publishable key). Every sensitive key stays in the API.

### 10.4 API delivery

```
merge on main → build Docker image → run migrations on staging → deploy staging → smoke test
                              ✋ owner approves the "production" GitHub Environment
              same image → run migrations on production → deploy production → smoke test
```

Migrations are always backward compatible (expand/contract), so rolling back means redeploying the previous image.

### 10.5 Mobile delivery

| Trigger                                                      | Result                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Merge on `main`, JS-only change (Expo fingerprint unchanged) | EAS Update publishes to the `staging` channel; Glooby β updates itself                                                                                                                                                                                      |
| Merge on `main`, native change (fingerprint changed)         | New staging build via EAS Build: Android APK through an EAS internal distribution link; iOS built locally for the owner's device in phase 1                                                                                                                 |
| Release (phase 3)                                            | release-please maintains a release PR (version + changelog from Conventional Commits) ✋ → merge creates tag `vX.Y.Z` → EAS Build (production) → EAS Submit to TestFlight and the Play internal track → ✋ owner submits for store review from the consoles |
| Urgent JS fix in production                                  | EAS Update to the `production` channel after owner approval                                                                                                                                                                                                 |

EAS manages build numbers (remote versioning). The store release workflow is written in the foundation but **disabled** until phase 3.

### 10.6 Distribution phases

| Phase                                  | Distribution                                                                                                                                    | Accounts                                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. Development and private alpha (now) | Android: EAS internal distribution link (APK). iOS: simulator + the owner's iPhone via a free Apple account and Xcode (re-signed every 7 days). | None                                                     |
| 2. Wider beta                          | TestFlight + Play internal testing track                                                                                                        | Apple Developer (99 $/year), Google Play (25 $ one-time) |
| 3. Public release                      | App Store + Play Store                                                                                                                          | Same accounts                                            |

A web build of the app is kept as a fallback option and is not built: it would add a target to maintain.

A production environment (stable database with backups) must exist before testers rely on the app with real data, at the latest at the start of phase 2.

### 10.7 Monitoring

- Sentry for app and API errors, tagged by release, with source maps uploaded by EAS.
- An uptime check on the API `/health` endpoint (free external service) with email alerts.

### 10.8 Store prerequisites

Tracked as a checklist in `docs/guides/releasing.md`, with a `wizard` for manual steps:

- developer accounts;
- privacy policy URL;
- in-app account deletion;
- Sign in with Apple, if any other social sign-in is offered;
- data collection forms on both stores.

---

## 11. Budget

Public prices checked on 2026-11-28.

| Phase                          | Running services                                                                                                                          | Estimate                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 1. Development & private alpha | Supabase free (staging), Fly.io staging (auto-stop), EAS free (15 iOS + 15 Android builds/month, 1,000 OTA MAU), Sentry free, GitHub free | about 0–5 $/month                        |
| 2. Wider beta                  | Adds production: Supabase Pro (25 $/month, backups) + Fly.io production (about 4 $/month); Apple and Google accounts                      | about 30 $/month + 99 $/year + 25 $ once |
| 3. Public release              | Same, plus EAS Starter (19 $/month) if quotas are exceeded                                                                                | about 30–60 $/month, plus AI usage later |

---

## 12. Foundation scope

### 12.1 In scope

| Block          | Content                                                                                                                                                                                                                                                                                                                                             |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo & tooling | pnpm + Turborepo monorepo, TypeScript strict, ESLint, Prettier, dependency-cruiser, Lefthook, commitlint                                                                                                                                                                                                                                            |
| Contract       | `@glooby/contracts` with the first schemas (health, profile) and the error code catalog                                                                                                                                                                                                                                                             |
| API            | Full `platform/` layer (validated config, RFC 9457 errors, pino logging, auth middleware, rate limiting, CORS, security headers). Routes: `GET /health` and authenticated `GET /me` returning the user's profile. Drizzle with a first migration (`profiles` table, created on first authenticated call). OpenAPI + Scalar. Integration test setup. |
| Mobile         | Expo Router, NativeWind, design system with placeholder tokens, i18n en/fr, RPC client + TanStack Query, Sentry. Minimal journey: email sign-in → "Hello, {name}" screen fed by `/me`, plus sign-out.                                                                                                                                               |
| Tests          | One example at every pyramid level, including a Maestro flow (launch + sign in)                                                                                                                                                                                                                                                                     |
| CI/CD          | PR checks, nightly E2E, API deploy (staging automatic, production behind approval, dry-run against staging), EAS Update and builds for staging, release-please, disabled store release workflow, Dependabot                                                                                                                                         |
| Environments   | Full local stack on Docker; staging: Supabase, Fly.io, EAS project, Sentry projects                                                                                                                                                                                                                                                                 |
| GitHub         | Repo, `main` protection, PR template with documentation checklist, environments and secrets                                                                                                                                                                                                                                                         |
| Agent setup    | Three `CLAUDE.md` files with the skill table (section 8.4); `.claude/settings.json` with permissions and hooks                                                                                                                                                                                                                                      |
| Documentation  | README, initial glossary, ADRs 0001–0006, architecture overview, brand platform, guides (local setup, adding a feature, releasing, secrets)                                                                                                                                                                                                         |

### 12.2 Out of scope

- Every book-related feature (library, collections, friends, feed), the external book catalog, AI features.
- Glooby's visual identity (palette, typography, mascot, icon).
- Sign in with Apple and Google (they require developer accounts).
- Production infrastructure (created at the start of phase 2) and store accounts.
- Web build of the app.

### 12.3 Definition of done

1. Following `docs/guides/local-setup.md` after a fresh clone gets the app running on a simulator against the local API in under 15 minutes.
2. A PR triggers the full CI and it passes.
3. A merge on `main` updates staging automatically: the API on Fly.io, and Glooby β through an OTA update.
4. On the staging app, a user can sign in by email and see "Hello" with data returned by the API.
5. The Maestro flow passes in the nightly CI run.
6. **Rehearsal:** the whole workflow of section 8 (spec, plan, TDD, review, PR, the three owner approvals) has been run end to end on a micro-feature (an "About" screen showing the app version), and the workflow docs have been adjusted from what was learned.

### 12.4 Delivery order

The implementation plan splits the work into about ten PR-sized batches. The first batch creates the GitHub repository and its protections, so that every later batch goes through the normal PR and CI path.

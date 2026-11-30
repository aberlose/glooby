# Batch 2 — Contracts & API Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `@glooby/contracts` and the `apps/api` Hono application with its platform (validated configuration, RFC 9457 errors, structured logs with request IDs, security headers, rate limiting, generated OpenAPI + Scalar), so that batch 3 only has to plug in the database, authentication and `GET /me`.

**Architecture:** `packages/contracts` exports Zod schemas and error codes as TypeScript source; it depends on `zod` only. `apps/api` builds every router with `createRouter()` (an `OpenAPIHono` that turns validation failures into problems). `createApp({ config, logger })` assembles the middleware, the docs and the module routes and exports `AppType`. `server.ts` is the only file that touches `process`. Cross-cutting code lives in `src/platform/`, and domain code lives in `src/modules/<domain>/`. The batch ships as **two PRs**: Part A (contracts & API skeleton) and Part B (platform hardening).

**Tech Stack:** Node 26.13.1, pnpm 12.23.0, TypeScript ~6.0.3, Hono 4.13, `@hono/zod-openapi` 1.6, `@hono/node-server` 2.1, `@scalar/hono-api-reference` 0.12, `hono-rate-limiter` 0.5, Zod 4.6, pino 10.4 (+ pino-pretty 13 in dev), Vitest 5.1 + `@vitest/coverage-v8`, tsx 4.23.

**Spec:** `docs/superpowers/specs/2026-11-28-foundation-design.md` (sections 3.1, 5, 6, 9.2), amended by `docs/adr/0007-public-repository.md`. **Roadmap:** `docs/superpowers/plans/2026-11-28-foundation-roadmap.md` (batch 2 row).

## Global Constraints

- Every file, comment, commit message and doc is in English.
- Folders and modules are named by concept, never by tool (`platform/`, `modules/`, not `hono/`).
- Packages import each other by package name (`@glooby/contracts`), never with `../../` paths across packages.
- Commit messages follow Conventional Commits and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Every shell runs Node 26.13.1: prefix commands with `export PATH=$HOME/.local/share/fnm/node-versions/v26.13.1/installation/bin:$PATH`, otherwise nvm's Node 22 runs the git hooks and `git push` fails.
- pnpm 12 refuses packages published less than 24 h ago (`minimumReleaseAge`). If an install fails for that reason, choose an older version of the package; never add an exclude.
- TypeScript stays on `~6.0.3` (typescript-eslint 8 supports `<6.1`).
- `strict` + `noUncheckedIndexedAccess` come from `@glooby/config/tsconfig/base.json`; never weaken them.
- Module boundaries are enforced by dependency-cruiser: fix the design, never the rule. The only rule change in this batch is the scoping fix of Task 2, which this plan justifies.
- Each PR stays around 400 changed lines (lockfile excluded).
- The agent never pushes to `main` and never merges a PR. The owner merges.
- Example environment files, when one is needed, are named `env.example`; this batch needs none (every variable has a default).

## Owner decisions

- **D1: Two PRs, one plan.** The batch is about 520 lines of code and tests plus docs. Part A (Tasks 1–6) ships contracts and the API skeleton; Part B (Tasks 7–10) ships the hardening. Both PRs use issue #2: Part A says `Part of #2`, Part B says `Closes #2`.
- **D2: tsx in development, a bundle in production.** `pnpm dev` runs `tsx watch`; relative imports have no extension. The production bundle is built with the Dockerfile in batch 3, its first consumer (added to the batch 3 roadmap row in Task 5).
- **D4: The minimum supported app version endpoint** (spec 3.1) belongs to batch 5; Task 5 adds it to that roadmap row.
- **D3: CodeQL default setup** is enabled in Part B (a repository setting, no file; not a required check).

## Design decisions taken in this plan

- **No CORS middleware.** No browser client exists, and the mobile app is not subject to CORS. Without CORS headers, browsers deny every cross-origin call, which is the strictest policy. A test pins it. When a browser client appears, add `hono/cors` with an explicit allow-list (written in `apps/api/CLAUDE.md`).
- **Rate limiting in memory, keyed on the socket IP address.** One instance runs per environment (Fly.io auto-stop). Behind Fly's proxy the socket address is the proxy's, so batch 7 must key on the `Fly-Client-IP` header (added to the batch 7 roadmap row in Task 5).
- **Problem `type` is `about:blank`**: the stable `code` extension member identifies the error, and clients translate it. Extension members: `code`, `requestId`, and `errors` for validation failures.
- **`contracts-depend-only-on-zod` applies to `packages/contracts/src/`**: the rule targets the contract's code. The package's tooling config (`eslint.config.js` imports `@glooby/config`) is not part of the contract.
- **esbuild's install script is denied** (`allowBuilds: esbuild: false`). tsx depends on esbuild, whose script only checks the platform binary that pnpm already installs. Denying it explicitly keeps pnpm 12 from failing on an unreviewed build.

## Review Focus

1. **A typo in an environment variable** (`PORT=abc`) must stop the server at startup with a message naming every invalid variable, not start on a wrong port or crash later. Covered by Task 3 (`names every invalid variable`) and the smoke test of Task 5 Step 4.
2. **An unexpected exception in a handler** (for example a database error carrying a connection string) must answer a generic `internal_error` problem without its message, and be logged with the request ID. Covered by Task 8 (`hides an unexpected error from the client and logs it`).
3. **A malformed JSON body** must answer `400 validation_failed`, not `500`. Covered by Task 8 (`answers malformed JSON with a validation_failed problem`).
4. **A client-supplied `X-Request-Id` crafted to forge log lines** must be replaced by a generated ID. Covered by Task 7 (`replaces a request ID that could forge log lines`).
5. **Error responses (404, 429, 500)** must carry the security headers and the request ID, like successful ones. Covered by Task 8 (`expectProblem` checks `requestId` against `X-Request-Id`) and Task 9 (`keeps security headers on error responses`).

---

## File Structure

```
glooby/
├── apps/api/                                 # @glooby/api
│   ├── src/
│   │   ├── app.ts                            # createApp(): middleware, docs, module routes; AppType
│   │   ├── app.test.ts                       # docs, security headers, CORS
│   │   ├── server.ts                         # process entry: config, logger, HTTP server, shutdown
│   │   ├── modules/health/
│   │   │   ├── health.routes.ts              # GET /health
│   │   │   └── health.routes.test.ts
│   │   └── platform/
│   │       ├── app-env.ts                    # AppEnv: per-request variables (B)
│   │       ├── config.ts (+ .test.ts)        # loadConfig(): env vars validated with Zod
│   │       ├── errors.ts (+ .test.ts)        # problem(), not-found/error handlers, validation hook (B)
│   │       ├── logger.ts (+ .test.ts)        # createLogger(), requestLogger() (B)
│   │       ├── rate-limit.ts (+ .test.ts)    # rateLimit() (B)
│   │       └── router.ts                     # createRouter()
│   ├── test/test-app.ts                      # createTestApp(): real app + captured logs (B)
│   ├── CLAUDE.md
│   ├── eslint.config.js · package.json · tsconfig.json
├── packages/contracts/                       # @glooby/contracts
│   ├── src/
│   │   ├── errors.ts                         # ErrorCode, ProblemDetails (B)
│   │   ├── health.ts                         # HealthResponse
│   │   └── index.ts
│   ├── eslint.config.js · package.json · tsconfig.json
├── packages/config/dependency-rules/index.cjs   # contracts rule scoped to src/
├── packages/config/test/dependency-rules.test.js
├── package.json                              # deps:check cruises apps too
├── pnpm-workspace.yaml                       # allowBuilds: esbuild: false
├── CLAUDE.md · docs/guides/local-setup.md · docs/architecture/overview.md
└── docs/superpowers/plans/2026-11-28-foundation-roadmap.md
```

(B) = created in Part B.

---

# Part A — Contracts & API skeleton (PR 1 of 2)

### Task 1: Branch and plan commit

**Files:**

- Create: `docs/superpowers/plans/2026-11-30-foundation-batch-2-api-platform.md` (this plan, already in the working tree)

**Interfaces:**

- Produces: branch `feat/2-api-skeleton` from an up-to-date `main`.

- [ ] **Step 1: Create the branch**

Use `superpowers:using-git-worktrees` if the executor works in a worktree; otherwise:

```bash
cd ~/Documents/Projects/glooby
git switch main && git pull --ff-only
git switch -c feat/2-api-skeleton
```

- [ ] **Step 2: Commit the plan**

```bash
git add docs/superpowers/plans/2026-11-30-foundation-batch-2-api-platform.md
git commit -m "docs: add batch 2 plan

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Boundary rules cover the apps

**Files:**

- Modify: `packages/config/test/dependency-rules.test.js` (miniature project and expected violations)
- Modify: `packages/config/dependency-rules/index.cjs:38,48`
- Modify: `package.json` (`deps:check`)

**Interfaces:**

- Produces: `pnpm deps:check` cruises `apps` and `packages`; `contracts-depend-only-on-zod` applies to `packages/contracts/src/` only.

- [ ] **Step 1: Write the failing test**

In `packages/config/test/dependency-rules.test.js`, move the contract fixture into `src/` and add the tooling config file that must stay allowed. Replace the `packages/contracts/index.ts` entry and the closing `};` of `project` with:

```js
  'packages/contracts/src/index.ts': [
    "import { readFileSync } from 'node:fs';",
    "import lodash from 'lodash';",
    "import zod from 'zod';",
    "import { other } from '../../other/index';",
    'export const contract = { readFileSync, lodash, zod, other };',
    '',
  ].join('\n'),
  // Allowed: the package's tooling config is not part of the contract.
  'packages/contracts/eslint.config.js': "export { other as default } from '../other/index';\n",
};
```

In the expected violations, replace the three `contracts-depend-only-on-zod` lines with:

```js
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> fs',
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> packages/contracts/node_modules/lodash/index.js',
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> packages/other/index.ts',
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @glooby/config test`
Expected: FAIL in `each boundary violation is reported, and only those`, with an unexpected `contracts-depend-only-on-zod: packages/contracts/eslint.config.js -> packages/other/index.ts`.

- [ ] **Step 3: Scope the rule to the contract's source**

In `packages/config/dependency-rules/index.cjs`, in **both** `contracts-depend-only-on-zod` rules, replace

```js
      from: { path: '^packages/contracts/', pathNot: '\\.test\\.ts$' },
```

with

```js
      from: { path: '^packages/contracts/src/', pathNot: '\\.test\\.ts$' },
```

- [ ] **Step 4: Cruise the apps too**

In the root `package.json`, set `"deps:check": "depcruise apps packages"`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm --filter @glooby/config test && pnpm deps:check`
Expected: 6 tests pass; `✔ no dependency violations found`.

- [ ] **Step 6: Commit**

```bash
git add package.json packages/config
git commit -m "build: check module boundaries in apps and scope the contracts rule to its source

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: API package and validated configuration

**Files:**

- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/eslint.config.js`
- Create: `apps/api/src/platform/config.ts`
- Test: `apps/api/src/platform/config.test.ts`
- Modify: `pnpm-workspace.yaml` (`allowBuilds`)

**Interfaces:**

- Produces: `loadConfig(env: Record<string, string | undefined>): Config` and `type Config = { PORT: number; LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent' }` in `apps/api/src/platform/config.ts`. Part B adds `RATE_LIMIT_PER_MINUTE: number`.

- [ ] **Step 1: Create the package files**

`apps/api/package.json`:

```json
{
  "name": "@glooby/api",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts | pino-pretty",
    "lint": "eslint .",
    "typecheck": "tsc",
    "test": "vitest run --coverage"
  },
  "dependencies": {
    "@hono/node-server": "^2.1.11",
    "@hono/zod-openapi": "^1.6.3",
    "@scalar/hono-api-reference": "^0.12.26",
    "hono": "^4.13.22",
    "pino": "^10.4.0",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@glooby/config": "workspace:*",
    "@types/node": "^26.6.11",
    "@vitest/coverage-v8": "^5.1.2",
    "eslint": "^10.16.0",
    "pino-pretty": "^13.2.0",
    "tsx": "^4.23.15",
    "typescript": "~6.0.3",
    "vitest": "^5.1.2"
  }
}
```

`@glooby/contracts` is added in Task 4, once the package exists.

`apps/api/tsconfig.json` (TypeScript 6 includes no `@types` package by default, hence `types`):

```json
{
  "extends": "@glooby/config/tsconfig/base.json",
  "compilerOptions": { "noEmit": true, "types": ["node"] },
  "include": ["src", "test"]
}
```

`apps/api/eslint.config.js`:

```js
import { createConfig } from '@glooby/config/eslint';

export default createConfig({ tsconfigRootDir: import.meta.dirname });
```

In `pnpm-workspace.yaml`, make `allowBuilds` read:

```yaml
allowBuilds:
  # esbuild's install script only checks its platform binary, which pnpm already installs.
  esbuild: false
  lefthook: true
```

- [ ] **Step 2: Install**

Run: `pnpm install`
Expected: `Done`, with no `ERR_PNPM_IGNORED_BUILDS`.

- [ ] **Step 3: Write the failing test**

`apps/api/src/platform/config.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

describe('loadConfig', () => {
  it('applies defaults when variables are absent', () => {
    expect(loadConfig({})).toEqual({ PORT: 3000, LOG_LEVEL: 'info' });
  });

  it('parses numbers from strings', () => {
    expect(loadConfig({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('names every invalid variable', () => {
    expect(() => loadConfig({ PORT: 'abc', LOG_LEVEL: 'loud' })).toThrow(/PORT[\s\S]*LOG_LEVEL/);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `pnpm --filter @glooby/api test`
Expected: FAIL, `Cannot find module './config'` (or `Failed to resolve import "./config"`).

- [ ] **Step 5: Write the implementation**

`apps/api/src/platform/config.ts`:

```ts
import { z } from 'zod';

const ConfigSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Config = z.infer<typeof ConfigSchema>;

/**
 * Reads the configuration from environment variables. Throws at startup, naming every invalid
 * variable, so a misconfigured server never starts.
 */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = ConfigSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid configuration:\n  ${problems.join('\n  ')}`);
  }
  return result.data;
}
```

- [ ] **Step 6: Run the checks to verify they pass**

Run: `pnpm --filter @glooby/api test && pnpm --filter @glooby/api lint && pnpm --filter @glooby/api typecheck`
Expected: 3 tests pass; lint and typecheck clean.

- [ ] **Step 7: Commit**

```bash
git add apps/api pnpm-workspace.yaml pnpm-lock.yaml
git commit -m "feat(api): add api package with validated configuration

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Contracts, health route and generated API docs

**Files:**

- Create: `packages/contracts/package.json`, `packages/contracts/tsconfig.json`, `packages/contracts/eslint.config.js`
- Create: `packages/contracts/src/health.ts`, `packages/contracts/src/index.ts`
- Create: `apps/api/src/platform/router.ts`, `apps/api/src/modules/health/health.routes.ts`, `apps/api/src/app.ts`
- Test: `apps/api/src/modules/health/health.routes.test.ts`, `apps/api/src/app.test.ts`

**Interfaces:**

- Consumes: nothing from Task 3 (configuration is wired in Task 5).
- Produces:
  - `@glooby/contracts`: `HealthResponse` (Zod schema, OpenAPI component id `HealthResponse`) and `type HealthResponse = { status: 'ok' }`.
  - `createRouter(): OpenAPIHono` in `apps/api/src/platform/router.ts`. Every module builds its routes with it.
  - `healthRoutes` in `apps/api/src/modules/health/health.routes.ts`.
  - `createApp()` and `type AppType = ReturnType<typeof createApp>` in `apps/api/src/app.ts`. Part B changes the signature to `createApp({ logger })`, then `createApp({ config, logger })`.
  - Routes: `GET /health` → `200 { "status": "ok" }`; `GET /openapi.json` (OpenAPI 3.1); `GET /docs` (Scalar UI).

- [ ] **Step 1: Write the failing tests**

`apps/api/src/modules/health/health.routes.test.ts`:

```ts
import { HealthResponse } from '@glooby/contracts';
import { expect, it } from 'vitest';
import { createApp } from '../../app';

it('GET /health answers ok', async () => {
  const response = await createApp().request('/health');
  expect(response.status).toBe(200);
  expect(HealthResponse.parse(await response.json())).toEqual({ status: 'ok' });
});
```

`apps/api/src/app.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('app', () => {
  it('publishes an OpenAPI document generated from the routes', async () => {
    const response = await createApp().request('/openapi.json');
    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
      components?: { schemas?: Record<string, unknown> };
    };
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/health');
    expect(Object.keys(document.components?.schemas ?? {})).toContain('HealthResponse');
  });

  it('serves the API reference UI', async () => {
    const response = await createApp().request('/docs');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('/openapi.json');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @glooby/api test`
Expected: FAIL, the two new files cannot resolve `@glooby/contracts` / `./app`.

- [ ] **Step 3: Create `@glooby/contracts`**

The package exports its TypeScript source: tsx, Vitest, Metro and the batch 3 bundler all compile it, so it has no build step.

`packages/contracts/package.json`:

```json
{
  "name": "@glooby/contracts",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc"
  },
  "dependencies": {
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@glooby/config": "workspace:*",
    "eslint": "^10.16.0",
    "typescript": "~6.0.3"
  }
}
```

`packages/contracts/tsconfig.json`:

```json
{
  "extends": "@glooby/config/tsconfig/base.json",
  "compilerOptions": { "noEmit": true },
  "include": ["src"]
}
```

`packages/contracts/eslint.config.js`:

```js
import { createConfig } from '@glooby/config/eslint';

export default createConfig({ tsconfigRootDir: import.meta.dirname });
```

`packages/contracts/src/health.ts` (`.meta({ id })` names the schema in the OpenAPI document):

```ts
import { z } from 'zod';

export const HealthResponse = z.object({ status: z.literal('ok') }).meta({ id: 'HealthResponse' });
export type HealthResponse = z.infer<typeof HealthResponse>;
```

`packages/contracts/src/index.ts`:

```ts
export * from './health';
```

Run: `pnpm install && pnpm --filter @glooby/api add @glooby/contracts@workspace:*`
Expected: `Done`; `apps/api/package.json` lists `"@glooby/contracts": "workspace:*"` and `apps/api/node_modules/@glooby/contracts` links to `packages/contracts`.

- [ ] **Step 4: Write the router, the health route and the app**

`apps/api/src/platform/router.ts`:

```ts
import { OpenAPIHono } from '@hono/zod-openapi';

/** Creates a router. Every module builds its routes with it, so they share the same behaviour. */
export function createRouter(): OpenAPIHono {
  return new OpenAPIHono();
}
```

`apps/api/src/modules/health/health.routes.ts`:

```ts
import { createRoute } from '@hono/zod-openapi';
import { HealthResponse } from '@glooby/contracts';
import { createRouter } from '../../platform/router';

const getHealth = createRoute({
  method: 'get',
  path: '/health',
  summary: 'Liveness check',
  responses: {
    200: {
      description: 'The API is running.',
      content: { 'application/json': { schema: HealthResponse } },
    },
  },
});

export const healthRoutes = createRouter().openapi(getHealth, (c) => c.json({ status: 'ok' }, 200));
```

`apps/api/src/app.ts`:

```ts
import { Scalar } from '@scalar/hono-api-reference';
import { healthRoutes } from './modules/health/health.routes';
import { createRouter } from './platform/router';

/** Assembles the API docs and every module's routes. */
export function createApp() {
  const app = createRouter();
  app.doc31('/openapi.json', { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: '/openapi.json' }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
```

`createApp` returns the result of `app.route(...)` so that `AppType` carries every route's types for the RPC client (ADR 0004). Chain each new module the same way: `return app.route('/', healthRoutes).route('/', otherRoutes);`.

- [ ] **Step 5: Run the checks to verify they pass**

Run: `pnpm test && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm format:check`
Expected: API 6 tests pass, config 6 tests pass; every other check clean.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts apps/api pnpm-lock.yaml
git commit -m "feat(api): add contracts package, health route and generated api docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Server entry point and documentation

**Files:**

- Create: `apps/api/src/server.ts`, `apps/api/CLAUDE.md`
- Modify: `docs/guides/local-setup.md`, `CLAUDE.md` (Where things live), `docs/architecture/overview.md` (Current state), `docs/superpowers/plans/2026-11-28-foundation-roadmap.md` (rows 2, 3, 7)

**Interfaces:**

- Consumes: `loadConfig` (Task 3), `createApp()` (Task 4).
- Produces: `pnpm --filter @glooby/api dev` serves the API on `PORT` (default 3000) with reload and readable logs.

- [ ] **Step 1: Write the server entry point**

`server.ts` is the only file that reads `process`; it is covered by the smoke test of Step 4, not by unit tests.

`apps/api/src/server.ts`:

```ts
import { serve } from '@hono/node-server';
import { pino } from 'pino';
import { createApp } from './app';
import { loadConfig } from './platform/config';

const config = loadConfig(process.env);
const logger = pino({ level: config.LOG_LEVEL });
const server = serve({ fetch: createApp().fetch, port: config.PORT }, (info) => {
  logger.info({ port: info.port }, 'API listening');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    logger.info({ signal }, 'shutting down');
    server.close(() => process.exit(0));
  });
}
```

- [ ] **Step 2: Write `apps/api/CLAUDE.md`**

```markdown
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
```

- [ ] **Step 3: Update the living docs**

In `docs/guides/local-setup.md`, replace the last line (`Later batches add the API, the database and the mobile app to this guide.`) with:

````markdown
## Run the API

```bash
pnpm --filter @glooby/api dev
```

- http://localhost:3000/health — liveness check
- http://localhost:3000/docs — API reference, generated from the routes

Configuration comes from environment variables, validated at startup by
`apps/api/src/platform/config.ts`; every variable has a default for local development.

Later batches add the database and the mobile app to this guide.
````

In the root `CLAUDE.md`, under `## Where things live`, add after the `packages/config` line:

```markdown
- apps/api — Hono API (rules in apps/api/CLAUDE.md) · packages/contracts — schemas and error codes shared by app and API
```

In `docs/architecture/overview.md`, in the Current state table, replace the row `| API platform, contracts | Not started (batch 2) |` with `| API platform, contracts | In progress (batch 2) |` (Prettier realigns the table).

In `docs/superpowers/plans/2026-11-28-foundation-roadmap.md`:

- row 2, at the end of "Delivers", append: `. Shipped as two PRs: contracts & API skeleton, then hardening (errors, request IDs and logging, security headers, rate limiting, CodeQL default setup)`;
- row 3, at the end of "Delivers", append: `; production bundle of the API built in the image (development runs on tsx)`;
- row 5, at the end of "Delivers", append: `; minimum supported app version endpoint and force-update screen (spec 3.1)`;
- row 7, at the end of "Delivers", append: `; rate limiter keyed on the \`Fly-Client-IP\` header instead of the proxy's socket address`.

Run: `pnpm format`

- [ ] **Step 4: Smoke-test the server**

```bash
(PORT=3999 pnpm --filter @glooby/api dev > /tmp/glooby-api.log 2>&1 &)
sleep 4
curl -s localhost:3999/health
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' localhost:3999/docs
pkill -f 'src/server.ts'
cat /tmp/glooby-api.log
cd apps/api && PORT=abc pnpm exec tsx src/server.ts; echo "exit=$?"; cd ../..
```

Expected: `{"status":"ok"}`; `200 text/html; charset=UTF-8`; the log shows `API listening` with `port: 3999`, pretty-printed. The last command prints `Invalid configuration:` and `PORT: Invalid input: expected number, received NaN`, then `exit=1`.

- [ ] **Step 5: Run every check**

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm test`
Expected: PASS for each.

- [ ] **Step 6: Commit**

```bash
git add apps/api CLAUDE.md docs
git commit -m "feat(api): add server entry point and api docs for agents and developers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Review and pull request (Part A)

**Files:** none.

- [ ] **Step 1: Verify**

Use `superpowers:verification-before-completion`. Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm test`
Expected: PASS for each. Check the size: `git diff main --stat -- . ':!pnpm-lock.yaml' | tail -1` reports about 300 lines.

- [ ] **Step 2: Final review**

Use `mattpocock-skills:code-review` against `main`. Standards axis: `CLAUDE.md` and `apps/api/CLAUDE.md`. Spec axis: this plan's Part A and spec sections 3.1, 5 and 6. Fix every finding, Minor included, with `superpowers:receiving-code-review`. A finding that belongs to Part B or a later batch goes into this plan's Part B or that batch's roadmap row.

- [ ] **Step 3: Push and open the PR**

Write the body with `mattpocock-skills:pr`, following `.github/pull_request_template.md`, with `Part of #2` instead of `Closes #`.

```bash
git push -u origin feat/2-api-skeleton
gh pr create --base main --title "feat(api): contracts and api skeleton" --body-file /tmp/glooby-pr-2a.md
gh pr checks --watch
```

Expected: `checks` and `secret-scan` pass. To edit the body later, use `gh api -X PATCH repos/aberlose/glooby/pulls/<n> -F body=@/tmp/glooby-pr-2a.md` (`gh pr edit` fails on this account).

- [ ] **Step 4: Hand over**

Give the owner the PR URL. **The owner merges** (squash). Part B starts only after the merge.

---

# Part B — Platform hardening (PR 2 of 2)

### Task 7: Request IDs and request logging

**Files:**

- Create: `apps/api/src/platform/app-env.ts`, `apps/api/src/platform/logger.ts`, `apps/api/test/test-app.ts`
- Modify: `apps/api/src/platform/router.ts`, `apps/api/src/app.ts`, `apps/api/src/server.ts`
- Modify: `apps/api/src/app.test.ts`, `apps/api/src/modules/health/health.routes.test.ts` (build the app with `createTestApp()`)
- Test: `apps/api/src/platform/logger.test.ts`

**Interfaces:**

- Consumes: `Config` (Task 3), `createRouter`, `createApp` (Task 4).
- Produces:
  - `interface AppEnv { Variables: { requestId: string; logger: Logger } }` in `platform/app-env.ts`. Handlers read `c.get('requestId')` and `c.get('logger')`.
  - `createLogger(config: Pick<Config, 'LOG_LEVEL'>, destination?: DestinationStream): Logger` and `requestLogger(root: Logger): MiddlewareHandler<AppEnv>` in `platform/logger.ts`.
  - `createRouter(): OpenAPIHono<AppEnv>`.
  - `createApp({ logger }: AppDependencies)`, where `interface AppDependencies { logger: Logger }` (Task 9 adds `config`).
  - `createTestApp()` in `apps/api/test/test-app.ts`, returning `{ app, logs: Record<string, unknown>[], request(path, init?) }` (Task 9 adds an `overrides` parameter and an `ip` argument).
  - Response header `X-Request-Id` on every response. A client-supplied value is kept when it matches `[\w\-=]{1,255}`, otherwise replaced by a UUID.

- [ ] **Step 1: Create the branch**

```bash
git switch main && git pull --ff-only
git switch -c feat/2-api-hardening
```

- [ ] **Step 2: Write the failing test**

`apps/api/src/platform/logger.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

describe('request logging', () => {
  it('logs each request once, tagged with the request ID returned to the client', async () => {
    const { request, logs } = createTestApp();
    const response = await request('/health');
    const requestId = response.headers.get('x-request-id');
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(logs).toEqual([
      expect.objectContaining({
        requestId,
        method: 'GET',
        path: '/health',
        status: 200,
        msg: 'request completed',
      }),
    ]);
  });

  it('keeps a well-formed request ID sent by the client', async () => {
    const { request } = createTestApp();
    const response = await request('/health', { headers: { 'x-request-id': 'client-id-123' } });
    expect(response.headers.get('x-request-id')).toBe('client-id-123');
  });

  it('replaces a request ID that could forge log lines', async () => {
    const { request } = createTestApp();
    const response = await request('/health', {
      headers: { 'x-request-id': 'abc" level=error msg="forged' },
    });
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @glooby/api test`
Expected: FAIL, `../../test/test-app` cannot be resolved.

- [ ] **Step 4: Write the implementation**

`apps/api/src/platform/app-env.ts`:

```ts
import type { RequestIdVariables } from 'hono/request-id';
import type { Logger } from 'pino';

/** Per-request values every handler can read with `c.get()`. */
export interface AppEnv {
  Variables: RequestIdVariables & { logger: Logger };
}
```

`AppEnv` has its own file so that `router.ts` and `errors.ts` (Task 8) can both import it without an import cycle.

`apps/api/src/platform/logger.ts`:

```ts
import type { MiddlewareHandler } from 'hono';
import { pino, type DestinationStream, type Logger } from 'pino';
import type { Config } from './config';
import type { AppEnv } from './app-env';

/** Creates the root logger: one JSON object per line on stdout, or on `destination`. */
export function createLogger(
  config: Pick<Config, 'LOG_LEVEL'>,
  destination?: DestinationStream,
): Logger {
  return pino({ level: config.LOG_LEVEL }, destination);
}

/**
 * Gives each request a child logger tagged with its request ID, and logs one line when the
 * request completes. Must run after the request ID middleware.
 */
export function requestLogger(root: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const logger = root.child({ requestId: c.get('requestId') });
    c.set('logger', logger);
    const start = performance.now();
    await next();
    logger.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - start),
      },
      'request completed',
    );
  };
}
```

`apps/api/src/platform/router.ts`:

```ts
import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from './app-env';

/** Creates a router. Every module builds its routes with it, so they share the same behaviour. */
export function createRouter(): OpenAPIHono<AppEnv> {
  return new OpenAPIHono<AppEnv>();
}
```

`apps/api/src/app.ts`:

```ts
import { Scalar } from '@scalar/hono-api-reference';
import { requestId } from 'hono/request-id';
import type { Logger } from 'pino';
import { healthRoutes } from './modules/health/health.routes';
import { requestLogger } from './platform/logger';
import { createRouter } from './platform/router';

export interface AppDependencies {
  logger: Logger;
}

/** Assembles the platform middleware, the API docs and every module's routes. */
export function createApp({ logger }: AppDependencies) {
  const app = createRouter();
  app.use(requestId(), requestLogger(logger));
  app.doc31('/openapi.json', { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: '/openapi.json' }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
```

`apps/api/test/test-app.ts`:

```ts
import { createApp } from '../src/app';
import { createLogger } from '../src/platform/logger';

/** Builds the real app, capturing its log lines in `logs`. */
export function createTestApp() {
  const logs: Record<string, unknown>[] = [];
  const logger = createLogger(
    { LOG_LEVEL: 'info' },
    {
      write: (line: string) => {
        logs.push(JSON.parse(line) as Record<string, unknown>);
      },
    },
  );
  const app = createApp({ logger });
  const request = (path: string, init?: RequestInit) => app.request(path, init);
  return { app, logs, request };
}
```

`apps/api/src/server.ts`:

```ts
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { loadConfig } from './platform/config';
import { createLogger } from './platform/logger';

const config = loadConfig(process.env);
const logger = createLogger(config);
const server = serve({ fetch: createApp({ logger }).fetch, port: config.PORT }, (info) => {
  logger.info({ port: info.port }, 'API listening');
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    logger.info({ signal }, 'shutting down');
    server.close(() => process.exit(0));
  });
}
```

- [ ] **Step 5: Build the app with `createTestApp()` in the existing tests**

`createApp()` now needs a logger. In `apps/api/src/app.test.ts`, replace `import { createApp } from './app';` with `import { createTestApp } from '../test/test-app';`, and each `createApp().request(` with `createTestApp().request(`.

In `apps/api/src/modules/health/health.routes.test.ts`, replace `import { createApp } from '../../app';` with `import { createTestApp } from '../../../test/test-app';`, and `createApp().request(` with `createTestApp().request(`.

- [ ] **Step 6: Run the checks to verify they pass**

Run: `pnpm --filter @glooby/api test && pnpm lint && pnpm typecheck && pnpm deps:check`
Expected: 9 API tests pass; every other check clean.

- [ ] **Step 7: Commit**

```bash
git add apps/api
git commit -m "feat(api): add request ids and structured request logging

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: RFC 9457 problem details

**Files:**

- Create: `packages/contracts/src/errors.ts`, `apps/api/src/platform/errors.ts`
- Modify: `packages/contracts/src/index.ts`, `apps/api/src/platform/router.ts`, `apps/api/src/app.ts`
- Test: `apps/api/src/platform/errors.test.ts`

**Interfaces:**

- Consumes: `AppEnv`, `createTestApp()`, `c.get('logger')`, `c.get('requestId')` (Task 7).
- Produces:
  - `@glooby/contracts`: `ErrorCode` (Zod enum `'validation_failed' | 'not_found' | 'rate_limited' | 'internal_error'`) and `ProblemDetails` (Zod object `{ type, title, status, detail?, code, requestId, errors?: { path, message }[] }`), each with its inferred type of the same name.
  - `problem(c: Context<AppEnv>, code: ErrorCode, extras?: { detail?: string; errors?: { path: string; message: string }[] }): Response` in `platform/errors.ts`, used by Task 9's rate limiter. It answers with `Content-Type: application/problem+json`.
  - `handleNotFound`, `handleError` and `validationHook` in `platform/errors.ts`.
  - Status per code: `validation_failed` 400, `not_found` 404, `rate_limited` 429, `internal_error` 500.

- [ ] **Step 1: Write the failing test**

`apps/api/src/platform/errors.test.ts`:

```ts
import { createRoute, z } from '@hono/zod-openapi';
import { ProblemDetails } from '@glooby/contracts';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

/** The real app plus two test-only routes: one validating a JSON body, one that crashes. */
function createAppWithTestRoutes() {
  const testApp = createTestApp();
  const greet = createRoute({
    method: 'post',
    path: '/greet',
    request: {
      body: { content: { 'application/json': { schema: z.object({ name: z.string() }) } } },
    },
    responses: { 200: { description: 'Greeting' } },
  });
  testApp.app
    .openapi(greet, (c) => c.text(`Hello, ${c.req.valid('json').name}`))
    .get('/crash', () => {
      throw new Error('database password is hunter2');
    });
  return testApp;
}

async function expectProblem(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toBe('application/problem+json');
  const body = ProblemDetails.parse(await response.json());
  expect(body).toMatchObject({ type: 'about:blank', status, code });
  expect(body.requestId).toBe(response.headers.get('x-request-id'));
  return body;
}

describe('error responses', () => {
  it('answers an unknown route with a not_found problem', async () => {
    const { request } = createTestApp();
    await expectProblem(await request('/nope'), 404, 'not_found');
  });

  it('lists each invalid field in a validation_failed problem', async () => {
    const { request } = createAppWithTestRoutes();
    const response = await request('/greet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 42 }),
    });
    const body = await expectProblem(response, 400, 'validation_failed');
    expect(body.errors).toEqual([{ path: 'name', message: expect.any(String) as string }]);
  });

  it('answers malformed JSON with a validation_failed problem', async () => {
    const { request } = createAppWithTestRoutes();
    const response = await request('/greet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"name":',
    });
    await expectProblem(response, 400, 'validation_failed');
  });

  it('hides an unexpected error from the client and logs it', async () => {
    const { request, logs } = createAppWithTestRoutes();
    const response = await request('/crash');
    const body = await expectProblem(response, 500, 'internal_error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
    expect(logs).toContainEqual(
      expect.objectContaining({ level: 50, requestId: body.requestId, msg: 'unhandled error' }),
    );
  });
});
```

The test routes are added to the app returned by `createTestApp()`: they are registered after the app's middleware, so they go through it, and `app.openapi` applies the app's validation hook.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @glooby/api test`
Expected: FAIL, `ProblemDetails` is not exported by `@glooby/contracts`.

- [ ] **Step 3: Add the error contract**

`packages/contracts/src/errors.ts`:

```ts
import { z } from 'zod';

/**
 * Stable, machine-readable error codes. Clients translate them; never rename or reuse one.
 */
export const ErrorCode = z.enum([
  'validation_failed',
  'not_found',
  'rate_limited',
  'internal_error',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

/**
 * Error body of every failed API call: RFC 9457 Problem Details plus Glooby extensions.
 */
export const ProblemDetails = z.object({
  type: z.string(),
  title: z.string(),
  status: z.int(),
  detail: z.string().optional(),
  code: ErrorCode,
  requestId: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetails>;
```

`packages/contracts/src/index.ts`:

```ts
export * from './errors';
export * from './health';
```

- [ ] **Step 4: Write the error handling**

`apps/api/src/platform/errors.ts`:

```ts
import type { Hook } from '@hono/zod-openapi';
import type { ErrorCode, ProblemDetails } from '@glooby/contracts';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AppEnv } from './app-env';

const problems = {
  validation_failed: { status: 400, title: 'Bad Request' },
  not_found: { status: 404, title: 'Not Found' },
  rate_limited: { status: 429, title: 'Too Many Requests' },
  internal_error: { status: 500, title: 'Internal Server Error' },
} as const satisfies Record<ErrorCode, { status: ContentfulStatusCode; title: string }>;

type ProblemExtras = Pick<ProblemDetails, 'detail' | 'errors'>;

/** Sends an RFC 9457 Problem Details response for a Glooby error code. */
export function problem(c: Context<AppEnv>, code: ErrorCode, extras: ProblemExtras = {}): Response {
  const { status, title } = problems[code];
  const body: ProblemDetails = {
    type: 'about:blank',
    title,
    status,
    code,
    requestId: c.get('requestId'),
    ...extras,
  };
  return c.json(body, status, { 'Content-Type': 'application/problem+json' });
}

function codeForStatus(status: number): ErrorCode | undefined {
  return (Object.keys(problems) as ErrorCode[]).find((code) => problems[code].status === status);
}

/** Answers unknown routes. */
export function handleNotFound(c: Context<AppEnv>): Response {
  return problem(c, 'not_found');
}

/**
 * Answers every error thrown by a handler. Unexpected errors are logged and hidden from the
 * client: their message may contain internal details.
 */
export function handleError(error: Error, c: Context<AppEnv>): Response {
  if (error instanceof HTTPException) {
    const code = codeForStatus(error.status);
    if (code) return problem(c, code, { detail: error.message });
  }
  c.get('logger').error({ err: error }, 'unhandled error');
  return problem(c, 'internal_error');
}

/** Turns a failed request validation into a `validation_failed` problem listing each issue. */
export const validationHook: Hook<unknown, AppEnv, string, Response | undefined> = (result, c) => {
  if (result.success) return undefined;
  return problem(c, 'validation_failed', {
    errors: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  });
};
```

Hono throws an `HTTPException` with status 400 for a malformed JSON body; `handleError` maps it to `validation_failed` through `codeForStatus`.

`apps/api/src/platform/router.ts`:

```ts
import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from './app-env';
import { validationHook } from './errors';

/**
 * Creates a router whose invalid requests are answered with a `validation_failed` problem.
 * Every module builds its routes with it.
 */
export function createRouter(): OpenAPIHono<AppEnv> {
  return new OpenAPIHono<AppEnv>({ defaultHook: validationHook });
}
```

`apps/api/src/app.ts`:

```ts
import { Scalar } from '@scalar/hono-api-reference';
import { requestId } from 'hono/request-id';
import type { Logger } from 'pino';
import { healthRoutes } from './modules/health/health.routes';
import { handleError, handleNotFound } from './platform/errors';
import { requestLogger } from './platform/logger';
import { createRouter } from './platform/router';

export interface AppDependencies {
  logger: Logger;
}

/** Assembles the platform middleware, the API docs and every module's routes. */
export function createApp({ logger }: AppDependencies) {
  const app = createRouter();
  app.use(requestId(), requestLogger(logger));
  app.notFound(handleNotFound);
  app.onError(handleError);
  app.doc31('/openapi.json', { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: '/openapi.json' }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
```

- [ ] **Step 5: Run the checks to verify they pass**

Run: `pnpm --filter @glooby/api test && pnpm lint && pnpm typecheck && pnpm deps:check`
Expected: 13 API tests pass; every other check clean.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts apps/api
git commit -m "feat(api): answer every error with rfc 9457 problem details

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Security headers and rate limiting

**Files:**

- Create: `apps/api/src/platform/rate-limit.ts`
- Modify: `apps/api/src/platform/config.ts`, `apps/api/src/platform/config.test.ts`, `apps/api/src/app.ts`, `apps/api/src/server.ts`, `apps/api/test/test-app.ts`, `apps/api/package.json` (adds `hono-rate-limiter`)
- Test: `apps/api/src/platform/rate-limit.test.ts`, `apps/api/src/app.test.ts`

**Interfaces:**

- Consumes: `problem()` (Task 8), `AppEnv`, `createLogger` (Task 7).
- Produces:
  - `Config.RATE_LIMIT_PER_MINUTE: number` (default 100).
  - `rateLimit(limitPerMinute: number): MiddlewareHandler<AppEnv>` in `platform/rate-limit.ts`.
  - `createApp({ config, logger }: AppDependencies)`, where `interface AppDependencies { config: Config; logger: Logger }`.
  - `createTestApp(overrides: Partial<Config> = {})`, whose `request(path, init?, ip = '203.0.113.1')` simulates a client connecting from `ip`.
  - Headers on every response: the `secureHeaders()` defaults (`X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `X-Frame-Options: SAMEORIGIN`, …), `RateLimit` and `RateLimit-Policy` (draft-7), and `Retry-After` on 429. No `Access-Control-Allow-Origin`.

- [ ] **Step 1: Add the dependency**

Run: `pnpm --filter @glooby/api add hono-rate-limiter@^0.5.4`
Expected: `+ hono-rate-limiter 0.5.4` (or a newer 0.5.x).

- [ ] **Step 2: Write the failing tests**

`apps/api/src/platform/rate-limit.test.ts`:

```ts
import { ProblemDetails } from '@glooby/contracts';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../../test/test-app';

describe('rate limiting', () => {
  it('answers a client over its limit with a rate_limited problem', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 2 });
    await request('/health');
    await request('/health');
    const response = await request('/health');
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
    expect(ProblemDetails.parse(await response.json()).code).toBe('rate_limited');
  });

  it('counts each client IP address separately', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 1 });
    await request('/health', undefined, '203.0.113.1');
    const response = await request('/health', undefined, '203.0.113.2');
    expect(response.status).toBe(200);
  });
});
```

`apps/api/src/app.test.ts` (full file; the last two tests are unchanged):

```ts
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/test-app';

function expectSecurityHeaders(response: Response) {
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.get('strict-transport-security')).toContain('max-age=');
  expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
}

describe('app', () => {
  it('sends security headers', async () => {
    expectSecurityHeaders(await createTestApp().request('/health'));
  });

  it('keeps security headers on error responses', async () => {
    const { request } = createTestApp({ RATE_LIMIT_PER_MINUTE: 1 });
    expectSecurityHeaders(await request('/nope')); // 404
    expectSecurityHeaders(await request('/health')); // 429: over the limit of 1
  });

  it('grants no cross-origin access to browsers', async () => {
    const response = await createTestApp().request('/health', {
      headers: { origin: 'https://evil.example' },
    });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('publishes an OpenAPI document generated from the routes', async () => {
    const response = await createTestApp().request('/openapi.json');
    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
      components?: { schemas?: Record<string, unknown> };
    };
    expect(document.openapi).toBe('3.1.0');
    expect(Object.keys(document.paths)).toContain('/health');
    expect(Object.keys(document.components?.schemas ?? {})).toContain('HealthResponse');
  });

  it('serves the API reference UI', async () => {
    const response = await createTestApp().request('/docs');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('/openapi.json');
  });
});
```

`grants no cross-origin access to browsers` passes from the start: it guards the "no CORS middleware" decision against a permissive CORS middleware added later.

In `apps/api/src/platform/config.test.ts`, change the defaults expectation to:

```ts
expect(loadConfig({})).toEqual({ PORT: 3000, LOG_LEVEL: 'info', RATE_LIMIT_PER_MINUTE: 100 });
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `pnpm --filter @glooby/api test`
Expected: 4 failures. `answers a client over its limit…` (status 200, not 429), `sends security headers` and `keeps security headers on error responses` (`x-content-type-options` is null), `applies defaults…` (no `RATE_LIMIT_PER_MINUTE`). Vitest does not type-check, so the extra arguments passed to `createTestApp` and `request` are ignored at this point; `pnpm typecheck` would reject them until Step 4.

- [ ] **Step 4: Write the implementation**

`apps/api/src/platform/config.ts`, add the variable to the schema:

```ts
const ConfigSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(100),
});
```

`apps/api/src/platform/rate-limit.ts`:

```ts
import { getConnInfo } from '@hono/node-server/conninfo';
import type { MiddlewareHandler } from 'hono';
import { rateLimiter } from 'hono-rate-limiter';
import { problem } from './errors';
import type { AppEnv } from './app-env';

/**
 * Limits each client IP address to `limitPerMinute` requests per minute. Counters live in
 * memory, so the limit applies per server instance.
 */
export function rateLimit(limitPerMinute: number): MiddlewareHandler<AppEnv> {
  return rateLimiter<AppEnv>({
    windowMs: 60_000,
    limit: limitPerMinute,
    standardHeaders: 'draft-7',
    keyGenerator: (c) => getConnInfo(c).remote.address ?? 'unknown',
    handler: (c) => problem(c, 'rate_limited'),
  });
}
```

`apps/api/src/app.ts`:

```ts
import { Scalar } from '@scalar/hono-api-reference';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import type { Logger } from 'pino';
import { healthRoutes } from './modules/health/health.routes';
import type { Config } from './platform/config';
import { handleError, handleNotFound } from './platform/errors';
import { requestLogger } from './platform/logger';
import { rateLimit } from './platform/rate-limit';
import { createRouter } from './platform/router';

export interface AppDependencies {
  config: Config;
  logger: Logger;
}

/** Assembles the platform middleware, the API docs and every module's routes. */
export function createApp({ config, logger }: AppDependencies) {
  const app = createRouter();
  app.use(
    requestId(),
    requestLogger(logger),
    secureHeaders(),
    rateLimit(config.RATE_LIMIT_PER_MINUTE),
  );
  app.notFound(handleNotFound);
  app.onError(handleError);
  app.doc31('/openapi.json', { openapi: '3.1.0', info: { title: 'Glooby API', version: '0.0.0' } });
  app.get('/docs', Scalar({ url: '/openapi.json' }));
  return app.route('/', healthRoutes);
}

/** Type of the whole API, used by the mobile app's RPC client. */
export type AppType = ReturnType<typeof createApp>;
```

The order matters: the request ID comes first so every response and log line carries it; the request logger wraps the rest so it logs the final status, rate-limited requests included.

In `apps/api/src/server.ts`, replace `createApp({ logger })` with `createApp({ config, logger })`.

`apps/api/test/test-app.ts`:

```ts
import { createApp } from '../src/app';
import { loadConfig, type Config } from '../src/platform/config';
import { createLogger } from '../src/platform/logger';

/**
 * Builds the real app with default configuration, capturing its log lines in `logs`.
 * `request` simulates a client connecting from `ip`, which the rate limiter keys on.
 */
export function createTestApp(overrides: Partial<Config> = {}) {
  const logs: Record<string, unknown>[] = [];
  const config = { ...loadConfig({}), ...overrides };
  const logger = createLogger(config, {
    write: (line: string) => {
      logs.push(JSON.parse(line) as Record<string, unknown>);
    },
  });
  const app = createApp({ config, logger });
  const request = (path: string, init?: RequestInit, ip = '203.0.113.1') =>
    app.request(path, init, { incoming: { socket: { remoteAddress: ip } } });
  return { app, logs, request };
}
```

The third argument of `app.request` stands in for the Node server bindings that `getConnInfo` reads the socket address from.

- [ ] **Step 5: Run the checks to verify they pass**

Run: `pnpm --filter @glooby/api test && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm format:check`
Expected: 18 API tests pass; every other check clean.

- [ ] **Step 6: Commit**

```bash
git add apps/api pnpm-lock.yaml
git commit -m "feat(api): add security headers and per-ip rate limiting

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: CodeQL, documentation, review and pull request (Part B)

**Files:**

- Modify: `apps/api/CLAUDE.md`, `docs/architecture/overview.md`

**Interfaces:**

- Consumes: everything above.
- Produces: CodeQL default setup enabled on `aberlose/glooby`; PR "feat(api): platform hardening" that closes #2.

- [ ] **Step 1: Enable CodeQL default setup**

```bash
gh api -X PATCH repos/aberlose/glooby/code-scanning/default-setup -f state=configured
```

Run (after about a minute): `gh api repos/aberlose/glooby/code-scanning/default-setup --jq '{state, languages}'`
Expected: `state` is `configured`, and `languages` includes `javascript-typescript` (and `actions`).

- [ ] **Step 2: Extend `apps/api/CLAUDE.md`**

Append to the `## Rules` section:

```markdown
- Answer every failure with an RFC 9457 problem: `problem(c, code)` from `platform/errors.ts`. Add new
  codes to `ErrorCode` in `@glooby/contracts`; never rename or reuse one. For unexpected failures, just
  throw: `handleError` logs the error and hides its message from the client.
- Log with `c.get('logger')`, which tags each line with the request ID. Never use `console`, and never
  log tokens, passwords or personal data.
- No CORS middleware: no browser client exists, so browsers get no cross-origin access. Add `hono/cors`
  with an explicit allow-list when one does.
- Rate limiting counts requests per client IP address, in memory, per instance (`RATE_LIMIT_PER_MINUTE`).
- Tests build the app with `createTestApp()` from `test/test-app.ts`; it captures log lines and lets
  a test choose the client IP address.
```

In `docs/architecture/overview.md`, in the Current state table, replace `| API platform, contracts | In progress (batch 2) |` with `| API platform, contracts | Batch 2 |`.

Run: `pnpm format`

- [ ] **Step 3: Smoke-test the server**

```bash
(PORT=3999 pnpm --filter @glooby/api dev > /tmp/glooby-api.log 2>&1 &)
sleep 4
curl -si localhost:3999/health | grep -iE '^(HTTP|x-request-id|ratelimit|x-content-type-options)'
curl -s localhost:3999/nope
pkill -f 'src/server.ts'
cat /tmp/glooby-api.log
```

Expected: `HTTP/1.1 200 OK`, an `x-request-id`, `ratelimit: limit=100, remaining=99, reset=60`, `x-content-type-options: nosniff`; `/nope` answers `{"type":"about:blank","title":"Not Found","status":404,"code":"not_found","requestId":"…"}`; the log shows one `request completed` line per request, each with its `requestId`.

- [ ] **Step 4: Verify**

Use `superpowers:verification-before-completion`. Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm test`
Expected: PASS for each. Size: `git diff main --stat -- . ':!pnpm-lock.yaml' | tail -1` reports about 350 lines.

- [ ] **Step 5: Commit**

```bash
git add apps/api/CLAUDE.md docs/architecture/overview.md
git commit -m "docs(api): document error, logging, cors and rate limiting rules

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Final review**

Use `mattpocock-skills:code-review` against `main`. Standards axis: `CLAUDE.md` and `apps/api/CLAUDE.md`. Spec axis: this plan's Part B and spec sections 3.1 and 5. Fix every finding, Minor included, with `superpowers:receiving-code-review`. A finding that belongs to a later batch goes into that batch's roadmap row.

- [ ] **Step 7: Push and open the PR**

Write the body with `mattpocock-skills:pr`, following `.github/pull_request_template.md`, with `Closes #2`. Mention that CodeQL default setup is enabled (repository setting, no file).

```bash
git push -u origin feat/2-api-hardening
gh pr create --base main --title "feat(api): platform hardening" --body-file /tmp/glooby-pr-2b.md
gh pr checks --watch
```

Expected: `checks` and `secret-scan` pass; CodeQL reports on the PR (not required).

- [ ] **Step 8: Hand over**

Give the owner the PR URL. **The owner merges** (squash). After the merge: `git switch main && git pull --ff-only`.

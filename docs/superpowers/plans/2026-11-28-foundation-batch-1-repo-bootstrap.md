# Batch 1 — Repo Bootstrap & Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the Glooby repository on GitHub with an empty but fully guarded monorepo: shared TypeScript/ESLint/Prettier config, module-boundary rules, git hooks, agent settings, founding docs and CI v1, so that every later batch goes through a PR with machine-checked quality gates.

**Architecture:** pnpm workspace orchestrated by Turborepo. `packages/config` (`@glooby/config`) owns the shared TypeScript, ESLint and Prettier configs and the dependency-cruiser rules, and tests them with fixtures. The repo root only re-exports these configs. GitHub Actions runs the same commands as the local hooks.

**Tech Stack:** Node 26.13.1, pnpm 12.23.0, Turborepo 2, TypeScript ~6.0.3, ESLint 10 + typescript-eslint 8, Prettier 3, dependency-cruiser 18, Lefthook 2, commitlint 21, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-28-foundation-design.md` (sections 6, 7, 8.4, 8.5, 9.1, 9.3). **Roadmap:** `docs/superpowers/plans/2026-11-28-foundation-roadmap.md`.

## Global Constraints

- Every file, comment, commit message and doc is in English.
- Folders and modules are named by concept, never by tool.
- Commit messages follow Conventional Commits and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Node is pinned in `.node-version` (`26.13.1`), pnpm in `packageManager` (`pnpm@12.23.0`).
- TypeScript stays on `~6.0.3`: typescript-eslint 8.74 supports `>=4.8.4 <6.1.0`, so TypeScript 7 must not be installed.
- `strict` + `noUncheckedIndexedAccess` in every TypeScript project.
- The agent never pushes to `main` after Task 2, and never merges a PR. The owner merges.
- Outward-facing commands (repo creation, pushes, issues, branch protection) are run only after the owner has approved this plan.

## Owner decision

**D1: Repository visibility = public (GitHub Free).** On GitHub Free, branch protection is available only for public repositories; a public repository also gets unlimited Actions minutes. Consequence: nothing secret may ever be committed — secrets live only in GitHub Environments, EAS and Fly.io (spec section 10.3), and gitleaks runs on every PR.

## Review Focus

1. **A machine running the wrong Node version** (for example the owner's current v22.12) should fail `pnpm install` with a clear engine error, not break later in an obscure way. Covered by Task 3 Step 5.
2. **Dependabot proposing TypeScript ≥ 6.1** would break typescript-eslint silently on the next PR. A Dependabot ignore rule must block it. Covered by Task 9 Step 3.
3. **The edit hook receiving paths with spaces, deleted files or non-code files** must not crash or block the agent. Covered by Task 7 Step 4.
4. **A fresh clone** must install the git hooks automatically. Covered by Task 10 Step 5.
5. **Prettier must never rewrite the lockfile or test fixtures** that intentionally contain violations. Covered by Task 3 (`.prettierignore`) and Task 4 Step 6.

---

## File Structure

```
glooby/
├── .claude/
│   ├── hooks/format-and-lint.sh        # PostToolUse hook: format + lint the edited file
│   └── settings.json                   # agent permissions and hooks
├── .github/
│   ├── workflows/ci.yml                # CI v1
│   ├── dependabot.yml
│   └── pull_request_template.md
├── docs/
│   ├── adr/0001…0006-*.md              # founding decisions
│   ├── architecture/overview.md        # system map v1
│   ├── guides/local-setup.md           # v1: prerequisites + install
│   └── product/brand.md                # brand platform
├── packages/config/                    # @glooby/config
│   ├── dependency-rules/index.cjs      # dependency-cruiser rules
│   ├── eslint/index.js                 # createConfig()
│   ├── prettier/index.js
│   ├── tsconfig/base.json
│   ├── test/
│   │   ├── config.test.js              # tsc + eslint behaviour tests
│   │   ├── dependency-rules.test.js    # dependency-cruiser behaviour tests
│   │   └── fixtures/…
│   ├── eslint.config.js
│   └── package.json
├── .dependency-cruiser.cjs             # re-exports @glooby/config rules
├── .editorconfig · .gitignore · .node-version · .prettierignore
├── CLAUDE.md · README.md
├── commitlint.config.js · eslint.config.js · prettier.config.js · lefthook.yml
├── package.json · pnpm-workspace.yaml · turbo.json
```

---

### Task 1: Local prerequisites (owner, manual)

**Files:** none.

**Interfaces:**

- Produces: Node 26.13.1 active in the repo folder, `pnpm` 12.23.0 available, `gh` authenticated.

- [ ] **Step 1: Install fnm (Node version manager that reads `.node-version`)**

The owner runs in a terminal:

```bash
brew install fnm
echo 'eval "$(fnm env --use-on-cd --version-file-strategy=recursive)"' >> ~/.zshrc
source ~/.zshrc
fnm install 26.13.1
```

- [ ] **Step 2: Enable pnpm through Corepack**

```bash
fnm exec --using=26.13.1 corepack enable
```

- [ ] **Step 3: Authenticate the GitHub CLI**

The owner runs `! gh auth login` in the Claude Code prompt (GitHub.com, HTTPS, browser login).

- [ ] **Step 4: Accept the Xcode license (needed from batch 4)**

```bash
sudo xcodebuild -license accept
```

- [ ] **Step 5: Verify**

Run: `cd ~/Documents/Projects/glooby && fnm use 26.13.1 && node -v && corepack pnpm@12.23.0 -v && gh auth status`
Expected: `v26.13.1`, `12.23.0`, and `Logged in to github.com account aberlose`.

---

### Task 2: GitHub repository, issues and `main` protection

**Files:**

- Modify: git history on `main` (bootstrap commit of the plans only)

**Interfaces:**

- Consumes: authenticated `gh` (Task 1).
- Produces: remote `origin` = `github.com/aberlose/glooby`; issues #1–#9 (one per roadmap batch); `main` protected (PR required, no force push, no deletion, linear history, admins included).

- [ ] **Step 1: Commit the plans on `main` (last direct commit to `main`)**

```bash
cd ~/Documents/Projects/glooby
git add docs/superpowers/plans
git commit -m "docs: add foundation roadmap and batch 1 plan

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Create the private repository and push `main`**

```bash
gh repo create glooby --public --source . --remote origin --push \
  --description "Glooby — share your reading life with the people you love"
```

Expected: `✓ Created repository aberlose/glooby on GitHub` and `✓ Pushed commits`.

- [ ] **Step 3: Restrict merge strategies to squash**

```bash
gh repo edit aberlose/glooby --enable-squash-merge --enable-merge-commit=false \
  --enable-rebase-merge=false --delete-branch-on-merge
```

- [ ] **Step 4: Protect `main`**

```bash
gh api -X PUT repos/aberlose/glooby/branches/main/protection --input - <<'EOF'
{
  "required_status_checks": null,
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false
}
EOF
```

`required_approving_review_count` is 0 because GitHub does not let a PR author approve their own PR; the owner's approval is the act of merging. Required status checks are added in Task 10, once the CI check names exist.

- [ ] **Step 5: Verify protection**

Run: `gh api repos/aberlose/glooby/branches/main/protection --jq '{admins: .enforce_admins.enabled, linear: .required_linear_history.enabled, force: .allow_force_pushes.enabled}'`
Expected: `{"admins":true,"force":false,"linear":true}`

- [ ] **Step 6: Create one issue per roadmap batch**

```bash
for title in \
  "Batch 1: repo bootstrap & tooling" \
  "Batch 2: contracts & API platform" \
  "Batch 3: database & authentication" \
  "Batch 4: mobile shell" \
  "Batch 5: mobile ↔ API vertical slice" \
  "Batch 6: end-to-end tests" \
  "Batch 7: staging & API delivery" \
  "Batch 8: mobile delivery" \
  "Batch 9: workflow rehearsal"; do
  gh issue create --repo aberlose/glooby --title "$title" \
    --body "See docs/superpowers/plans/2026-11-28-foundation-roadmap.md"
done
```

Expected: issues #1 to #9 created, in this order.

- [ ] **Step 7: Create the batch branch**

```bash
git switch -c chore/1-repo-bootstrap
```

---

### Task 3: Workspace root

**Files:**

- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.node-version`, `.editorconfig`, `.gitignore`, `.prettierignore`

**Interfaces:**

- Produces: root scripts `build`, `lint`, `typecheck`, `test`, `format`, `format:check`, `deps:check`, used by hooks (Tasks 6–7) and CI (Task 9).

- [ ] **Step 1: Create `.node-version`**

```
26.13.1
```

- [ ] **Step 2: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - apps/*
  - packages/*

engineStrict: true
```

- [ ] **Step 3: Create `package.json`**

```json
{
  "name": "glooby",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@12.23.0",
  "engines": {
    "node": ">=26.13.1"
  },
  "scripts": {
    "build": "turbo run build",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "deps:check": "depcruise packages",
    "prepare": "lefthook install"
  }
}
```

`deps:check` cruises `packages` only because `apps/` does not exist yet; batches 2 and 4 change it to `depcruise apps packages`.

- [ ] **Step 4: Create `turbo.json`, `.editorconfig`, `.gitignore`, `.prettierignore`**

`turbo.json`:

```json
{
  "$schema": "https://turborepo.com/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "lint": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "test": { "dependsOn": ["^build"] }
  }
}
```

`.editorconfig`:

```ini
root = true

[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true

[*.md]
trim_trailing_whitespace = false
```

`.gitignore`:

```gitignore
node_modules/
dist/
coverage/
.turbo/
.DS_Store
*.log
.env
.env.local
.env.*.local
.env.staging
.env.production
```

`.prettierignore`:

```
pnpm-lock.yaml
dist/
coverage/
.turbo/
packages/config/test/fixtures/
```

- [ ] **Step 5: Verify the Node engine guard (Review Focus 1)**

Run: `fnm install 22 && fnm exec --using=22 corepack pnpm install`
Expected: FAIL with an `ERR_PNPM_UNSUPPORTED_ENGINE` error mentioning `>=26.13.1`. If the install succeeds instead, stop and report it: the engine guard does not work and must be fixed before continuing.

- [ ] **Step 6: Install root dev dependencies with Node 26**

```bash
pnpm add -Dw turbo@^2.11.13 prettier@^3.10.1 dependency-cruiser@^18.9.0 \
  lefthook@^2.2.4 @commitlint/cli@^21.3.0 @commitlint/config-conventional@^21.3.0 \
  typescript@~6.0.3
```

Expected: `pnpm-lock.yaml` created; `lefthook install` runs through `prepare` (a `sync hooks` message). If pnpm reports ignored build scripts for `lefthook`, add `onlyBuiltDependencies: [lefthook]` to `pnpm-workspace.yaml` and run `pnpm install` again.

- [ ] **Step 7: Commit**

Do not run Prettier yet: its shared config arrives in Task 4.

```bash
git add .node-version pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json \
  .editorconfig .gitignore .prettierignore
git commit -m "chore: set up pnpm workspace and turborepo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `@glooby/config` — TypeScript, ESLint and Prettier

**Files:**

- Create: `packages/config/package.json`, `packages/config/tsconfig/base.json`, `packages/config/eslint/index.js`, `packages/config/prettier/index.js`, `packages/config/eslint.config.js`
- Create: `packages/config/test/config.test.js`
- Create fixtures: `packages/config/test/fixtures/{valid,unchecked-index,floating-promise,type-imports}/…`
- Create: `eslint.config.js`, `prettier.config.js` (root)
- Modify: `package.json` (root devDependency on `@glooby/config`)

**Interfaces:**

- Produces:
  - `@glooby/config/tsconfig/base.json` — every TS project `extends` it.
  - `createConfig({ tsconfigRootDir: string, ignores?: string[] }): Linter.Config[]` from `@glooby/config/eslint` — every package's `eslint.config.js` calls it with `import.meta.dirname`.
  - `@glooby/config/prettier` — default export, Prettier options.

- [ ] **Step 1: Create the package manifest**

`packages/config/package.json`:

```json
{
  "name": "@glooby/config",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "exports": {
    "./eslint": "./eslint/index.js",
    "./prettier": "./prettier/index.js",
    "./tsconfig/base.json": "./tsconfig/base.json",
    "./dependency-rules": "./dependency-rules/index.cjs"
  },
  "scripts": {
    "lint": "eslint .",
    "test": "node --test test/"
  }
}
```

Then install its dependencies:

```bash
pnpm --filter @glooby/config add eslint@^10.16.0 @eslint/js@^10.0.1 \
  typescript-eslint@^8.74.0 eslint-config-prettier@^10.1.9 globals@^17.14.0
pnpm --filter @glooby/config add -D typescript@~6.0.3 dependency-cruiser@^18.9.0
pnpm add -Dw @glooby/config@workspace:*
```

- [ ] **Step 2: Write the failing behaviour tests**

`packages/config/test/config.test.js`:

```js
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/${name}/`, import.meta.url));
const run = (bin, args, cwd) =>
  spawnSync('pnpm', ['exec', bin, ...args], { cwd, encoding: 'utf8' });

test('valid code type-checks with the base tsconfig', () => {
  const result = run('tsc', ['-p', '.'], fixture('valid'));
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('unchecked index access is a type error', () => {
  const result = run('tsc', ['-p', '.'], fixture('unchecked-index'));
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /possibly 'undefined'/);
});

test('floating promises are lint errors', () => {
  const result = run('eslint', ['index.ts'], fixture('floating-promise'));
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /@typescript-eslint\/no-floating-promises/);
});

test('type-only imports must use `import type`', () => {
  const result = run('eslint', ['index.ts'], fixture('type-imports'));
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /@typescript-eslint\/consistent-type-imports/);
});

test('valid code passes lint', () => {
  const result = run('eslint', ['index.ts'], fixture('valid'));
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
```

- [ ] **Step 3: Create the fixtures**

Each fixture folder gets the same `tsconfig.json` and `eslint.config.js`:

`packages/config/test/fixtures/<name>/tsconfig.json`:

```json
{
  "extends": "../../../tsconfig/base.json",
  "compilerOptions": { "noEmit": true },
  "include": ["*.ts"]
}
```

`packages/config/test/fixtures/<name>/eslint.config.js`:

```js
import { createConfig } from '../../../eslint/index.js';

export default createConfig({ tsconfigRootDir: import.meta.dirname });
```

`fixtures/valid/index.ts`:

```ts
const values: number[] = [1, 2, 3];

export const first: string = values[0]?.toFixed(2) ?? 'none';
```

`fixtures/unchecked-index/index.ts`:

```ts
const values: number[] = [1, 2, 3];

export const first: string = values[0].toFixed(2);
```

`fixtures/floating-promise/index.ts`:

```ts
async function save(): Promise<number> {
  return Promise.resolve(1);
}

export function onPress(): void {
  save();
}
```

`fixtures/type-imports/user.ts`:

```ts
export interface User {
  name: string;
}
```

`fixtures/type-imports/index.ts`:

```ts
import { User } from './user';

export function greet(user: User): string {
  return `Hello, ${user.name}`;
}
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `pnpm --filter @glooby/config test`
Expected: FAIL — `tsc` cannot find `../../../tsconfig/base.json` and ESLint cannot import `../../../eslint/index.js`.

- [ ] **Step 5: Implement the shared configs**

`packages/config/tsconfig/base.json`:

```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "moduleDetection": "force",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "skipLibCheck": true
  }
}
```

`packages/config/eslint/index.js`:

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Shared ESLint flat config for every Glooby package.
 * TypeScript files get the strict type-checked rules; plain JS config files get the
 * non-type-aware subset, because they are not part of any tsconfig.
 *
 * @param {{ tsconfigRootDir: string, ignores?: string[] }} options
 */
export function createConfig({ tsconfigRootDir, ignores = [] }) {
  return defineConfig(
    { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/coverage/**', ...ignores] },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        '@typescript-eslint/consistent-type-imports': 'error',
        '@typescript-eslint/no-import-type-side-effects': 'error',
      },
    },
    {
      files: ['**/*.{js,cjs,mjs}'],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },
    {
      files: ['**/*.cjs'],
      languageOptions: { sourceType: 'commonjs' },
      rules: { '@typescript-eslint/no-require-imports': 'off' },
    },
    prettier,
  );
}
```

`packages/config/prettier/index.js`:

```js
/** @type {import('prettier').Config} */
export default {
  printWidth: 100,
  singleQuote: true,
  trailingComma: 'all',
};
```

`packages/config/eslint.config.js`:

```js
import { createConfig } from './eslint/index.js';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['test/fixtures/**'],
});
```

Root `eslint.config.js` (lints the root config files only; each package has its own config):

```js
import { createConfig } from '@glooby/config/eslint';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['apps/**', 'packages/**'],
});
```

Root `prettier.config.js`:

```js
export { default } from '@glooby/config/prettier';
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `pnpm --filter @glooby/config test`
Expected: PASS, 5 tests.

Then run: `pnpm format:check`
Expected: the fixtures are not reported (they are in `.prettierignore`); any other reported file is fixed with `pnpm format` (Review Focus 5).

- [ ] **Step 7: Run lint**

Run: `pnpm lint && pnpm exec eslint eslint.config.js prettier.config.js`
Expected: PASS, no errors.

- [ ] **Step 8: Format the repository once and commit**

```bash
pnpm format
git add packages/config eslint.config.js prettier.config.js package.json pnpm-lock.yaml docs
git commit -m "feat(config): add shared typescript, eslint and prettier configs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

`pnpm format` also normalizes the existing spec and plan Markdown files; that is expected.

---

### Task 5: Module-boundary rules (dependency-cruiser)

**Files:**

- Create: `packages/config/dependency-rules/index.cjs`, `.dependency-cruiser.cjs`
- Create: `packages/config/test/dependency-rules.test.js`
- Create fixtures under `packages/config/test/fixtures/boundaries/`

**Interfaces:**

- Consumes: `@glooby/config` package (Task 4).
- Produces: rule names used in later batches' docs and CI output: `no-circular`, `packages-never-depend-on-apps`, `no-runtime-imports-between-apps`, `only-mobile-may-import-api-types`, `contracts-depend-only-on-zod`, `api-repository-is-the-bottom-layer`, `api-service-never-imports-routes`, `api-modules-talk-through-services`, `not-to-unresolvable`.

- [ ] **Step 1: Write the failing test**

`packages/config/test/dependency-rules.test.js`:

```js
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('./fixtures/boundaries/', import.meta.url));
const config = fileURLToPath(new URL('../dependency-rules/index.cjs', import.meta.url));

function violations() {
  const result = spawnSync(
    'pnpm',
    ['exec', 'depcruise', 'apps', 'packages', '--config', config, '--output-type', 'json'],
    { cwd, encoding: 'utf8' },
  );
  const report = JSON.parse(result.stdout);
  return report.summary.violations.map((v) => `${v.rule.name}: ${v.from} -> ${v.to}`).sort();
}

test('each boundary violation is reported, and only those', () => {
  assert.deepEqual(violations(), [
    'api-modules-talk-through-services: apps/api/src/modules/feed/feed.service.ts -> apps/api/src/modules/books/books.repository.ts',
    'api-repository-is-the-bottom-layer: apps/api/src/modules/books/books.repository.ts -> apps/api/src/modules/books/books.service.ts',
    'no-runtime-imports-between-apps: apps/mobile/runtime.ts -> apps/api/app.ts',
    'packages-never-depend-on-apps: packages/lib/index.ts -> apps/api/app.ts',
  ]);
});
```

`apps/mobile/types.ts` (a type-only import from the API) is deliberately absent from the expected list: it is allowed.

- [ ] **Step 2: Create the fixtures**

Under `packages/config/test/fixtures/boundaries/`:

`apps/api/app.ts`:

```ts
export type AppType = { ok: true };
export const app = { ok: true };
```

`apps/mobile/types.ts`:

```ts
import type { AppType } from '../api/app';

export type Client = AppType;
```

`apps/mobile/runtime.ts`:

```ts
import { app } from '../api/app';

export const leaked = app;
```

`packages/lib/index.ts`:

```ts
import { app } from '../../apps/api/app';

export const leaked = app;
```

`apps/api/src/modules/books/books.service.ts`:

```ts
export const listBooks = (): string[] => [];
```

`apps/api/src/modules/books/books.repository.ts`:

```ts
import { listBooks } from './books.service';

export const findBooks = listBooks;
```

`apps/api/src/modules/feed/feed.service.ts`:

```ts
import { findBooks } from '../books/books.repository';

export const feed = findBooks;
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @glooby/config test`
Expected: FAIL — `dependency-rules/index.cjs` does not exist.

- [ ] **Step 4: Implement the rules**

`packages/config/dependency-rules/index.cjs`:

```js
/**
 * Module-boundary rules from the foundation spec (section 6).
 * Paths are relative to the directory dependency-cruiser runs from (the repo root).
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'packages-never-depend-on-apps',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'no-runtime-imports-between-apps',
      comment: "Apps never import each other's runtime code.",
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/', pathNot: '^apps/$1/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'only-mobile-may-import-api-types',
      comment: 'The only allowed cross-app import is a type-only import from mobile to api.',
      severity: 'error',
      from: { path: '^apps/([^/]+)/', pathNot: '^apps/mobile/' },
      to: { path: '^apps/', pathNot: '^apps/$1/' },
    },
    {
      name: 'contracts-depend-only-on-zod',
      severity: 'error',
      from: { path: '^packages/contracts/', pathNot: '\\.test\\.ts$' },
      to: { dependencyTypes: ['npm', 'npm-dev', 'npm-peer', 'npm-optional'], pathNot: '/zod/' },
    },
    {
      name: 'api-repository-is-the-bottom-layer',
      severity: 'error',
      from: { path: '^apps/api/src/modules/.+\\.repository\\.ts$' },
      to: { path: '\\.(service|routes)\\.ts$' },
    },
    {
      name: 'api-service-never-imports-routes',
      severity: 'error',
      from: { path: '^apps/api/src/modules/.+\\.service\\.ts$' },
      to: { path: '\\.routes\\.ts$' },
    },
    {
      name: 'api-modules-talk-through-services',
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/' },
      to: {
        path: '^apps/api/src/modules/',
        pathNot: ['^apps/api/src/modules/$1/', '\\.service\\.ts$'],
      },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist|coverage|\\.turbo|test/fixtures)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.cjs', '.mjs', '.json'],
    },
  },
};
```

`tsPreCompilationDeps: true` is what lets dependency-cruiser see type-only imports.

Root `.dependency-cruiser.cjs`:

```js
module.exports = require('@glooby/config/dependency-rules');
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `pnpm --filter @glooby/config test`
Expected: PASS, 6 tests.

- [ ] **Step 6: Run the real check on the repo**

Run: `pnpm deps:check`
Expected: `✔ no dependency violations found` (the fixtures are excluded by the `test/fixtures` pattern).

- [ ] **Step 7: Commit**

```bash
git add packages/config .dependency-cruiser.cjs
git commit -m "feat(config): enforce module boundaries with dependency-cruiser

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Git hooks and commit conventions

**Files:**

- Create: `lefthook.yml`, `commitlint.config.js`

**Interfaces:**

- Consumes: root scripts (Task 3), `@glooby/config` (Task 4).
- Produces: pre-commit (format + lint staged files), commit-msg (commitlint), pre-push (typecheck, dependency rules, tests).

- [ ] **Step 1: Create `commitlint.config.js`**

```js
export default {
  extends: ['@commitlint/config-conventional'],
};
```

- [ ] **Step 2: Create `lefthook.yml`**

```yaml
pre-commit:
  parallel: true
  jobs:
    - name: format
      glob: '*.{js,cjs,mjs,ts,tsx,json,md,yml,yaml}'
      run: pnpm exec prettier --write --ignore-unknown {staged_files}
      stage_fixed: true
    - name: lint
      glob: '*.{js,cjs,mjs,ts,tsx}'
      run: pnpm exec eslint --no-warn-ignored {staged_files}

commit-msg:
  jobs:
    - name: commitlint
      run: pnpm exec commitlint --edit {1}

pre-push:
  jobs:
    - name: typecheck
      run: pnpm typecheck
    - name: dependency rules
      run: pnpm deps:check
    - name: tests
      run: pnpm test
```

- [ ] **Step 3: Install the hooks**

Run: `pnpm exec lefthook install`
Expected: `sync hooks: ✔️ (pre-commit, commit-msg, pre-push)`.

- [ ] **Step 4: Verify a bad commit message is rejected**

```bash
git add lefthook.yml commitlint.config.js
git commit -m "added hooks"
```

Expected: FAIL from commitlint with `subject may not be empty` and `type may not be empty`.

- [ ] **Step 5: Commit with a valid message**

```bash
git commit -m "chore: add git hooks and commit message linting

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Expected: PASS; the `format` and `lint` jobs run on the staged files.

---

### Task 7: Agent setup

**Files:**

- Create: `CLAUDE.md`, `.claude/settings.json`, `.claude/hooks/format-and-lint.sh`

**Interfaces:**

- Consumes: root scripts (Task 3).
- Produces: the agent's rules, skill table, permissions and edit hook. Batches 2 and 4 add `apps/api/CLAUDE.md` and `apps/mobile/CLAUDE.md`.

- [ ] **Step 1: Write `CLAUDE.md`**

Use the `mattpocock-skills:writing-for-agents` skill while writing it. Content:

```markdown
# Glooby

Mobile app (Expo) + TypeScript API (Hono) to track books and share reading with friends.
Spec: docs/superpowers/specs/2026-11-28-foundation-design.md. Brand: docs/product/brand.md.

## Commands

- `pnpm install` — install (Node version from `.node-version`, enforced)
- `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm deps:check` — the checks CI runs
- `pnpm format` — format everything with Prettier

## Rules

- Everything in the repo is in English: code, comments, docs, commits.
- Name folders and modules by concept, never by tool (`migrations/`, not `drizzle/`).
- Commits follow Conventional Commits.
- Never push to `main`, never merge a PR: the owner approves the spec, the plan and every PR.
- Work on a branch `feat/<issue>-<slug>` or `chore/<issue>-<slug>`; one PR per plan batch, about 400 changed lines at most.
- Update the docs a change affects in the same PR: GLOSSARY.md, docs/adr, docs/architecture, docs/guides, CLAUDE.md files.
- Use GLOSSARY.md terms in code, API and copy. Create ADRs only for decisions that are hard to reverse, surprising without context and the result of a real trade-off.
- Module boundaries are enforced by dependency-cruiser (`.dependency-cruiser.cjs`); fix the design, never the rule.
- TypeScript stays below 6.1 until typescript-eslint supports newer versions.

## Workflow and skills

| Task size    | Path                                           |
| ------------ | ---------------------------------------------- |
| Fix          | systematic-debugging → failing test → fix → PR |
| Small change | short design approved in chat → TDD → PR       |
| Feature      | full lifecycle below                           |

Feature lifecycle: brainstorming (+ grilling for large features, + domain-modeling) → spec approved →
writing-plans → plan approved → using-git-worktrees → subagent-driven-development with
test-driven-development (codebase-design for module interfaces) → verification-before-completion →
code-review → pr + finishing-a-development-branch → owner merges.

Use exactly these skills for these roles; do not use the overlapping ones in parentheses:
debugging = superpowers:systematic-debugging (not diagnosing-bugs); TDD = superpowers:test-driven-development
(not mattpocock tdd); final review = mattpocock code-review (not requesting-code-review);
review feedback = superpowers:receiving-code-review; PR body = mattpocock pr; UI prototypes = mattpocock
prototype; official-docs research = mattpocock research; manual owner steps = mattpocock wizard.

## Where things live

- docs/product — brand and product vision · docs/architecture — system map · docs/adr — decisions
- docs/guides — how-tos (start with local-setup.md) · docs/superpowers/{specs,plans} — work artifacts
- packages/config — shared TS/ESLint/Prettier configs and dependency rules
```

- [ ] **Step 2: Write `.claude/settings.json`**

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": [
      "Bash(pnpm install)",
      "Bash(pnpm install:*)",
      "Bash(pnpm lint)",
      "Bash(pnpm typecheck)",
      "Bash(pnpm test)",
      "Bash(pnpm test:*)",
      "Bash(pnpm build)",
      "Bash(pnpm format)",
      "Bash(pnpm format:check)",
      "Bash(pnpm deps:check)",
      "Bash(pnpm --filter:*)",
      "Bash(pnpm exec prettier:*)",
      "Bash(pnpm exec eslint:*)",
      "Bash(pnpm exec tsc:*)",
      "Bash(git status)",
      "Bash(git diff:*)",
      "Bash(git log:*)"
    ],
    "deny": [
      "Read(**/.env)",
      "Read(**/.env.local)",
      "Read(**/.env.*.local)",
      "Read(**/.env.staging)",
      "Read(**/.env.production)",
      "Bash(git push --force:*)",
      "Bash(git push -f:*)",
      "Bash(git push --force-with-lease:*)",
      "Bash(git push origin main:*)",
      "Bash(git push origin HEAD:main:*)",
      "Bash(git reset --hard:*)",
      "Bash(git clean -f:*)",
      "Bash(git clean -fd:*)",
      "Bash(git branch -D:*)",
      "Bash(gh pr merge:*)",
      "Bash(gh repo delete:*)"
    ]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write|MultiEdit",
        "hooks": [
          {
            "type": "command",
            "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/format-and-lint.sh"
          }
        ]
      }
    ]
  }
}
```

- [ ] **Step 3: Write the hook script**

`.claude/hooks/format-and-lint.sh`:

```bash
#!/usr/bin/env bash
# Formats the file Claude just edited and lints it.
# Lint errors are sent back to Claude (exit code 2) so it fixes them immediately.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty')
if [ -z "$file" ] || [ ! -f "$file" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx | *.json | *.md | *.yml | *.yaml)
    pnpm exec prettier --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1 || true
    ;;
esac

case "$file" in
  *.js | *.cjs | *.mjs | *.ts | *.tsx)
    if ! output=$(pnpm exec eslint --no-warn-ignored "$file" 2>&1); then
      printf 'ESLint errors in %s:\n%s\n' "$file" "$output" >&2
      exit 2
    fi
    ;;
esac

exit 0
```

Run: `chmod +x .claude/hooks/format-and-lint.sh`

- [ ] **Step 4: Verify the hook (Review Focus 3)**

```bash
cd ~/Documents/Projects/glooby
export CLAUDE_PROJECT_DIR=$PWD
mkdir -p "packages/config/tmp dir"
printf 'export const x = 1;;\n' > "packages/config/tmp dir/bad.js"
printf 'export const unused = () => { let y = 1; };\n' > "packages/config/tmp dir/lint.js"

echo "{\"tool_input\":{\"file_path\":\"$PWD/packages/config/tmp dir/bad.js\"}}" | .claude/hooks/format-and-lint.sh; echo "exit=$?"
cat "packages/config/tmp dir/bad.js"
echo "{\"tool_input\":{\"file_path\":\"$PWD/packages/config/tmp dir/lint.js\"}}" | .claude/hooks/format-and-lint.sh; echo "exit=$?"
echo '{"tool_input":{"file_path":"/does/not/exist.ts"}}' | .claude/hooks/format-and-lint.sh; echo "exit=$?"
echo '{"tool_input":{}}' | .claude/hooks/format-and-lint.sh; echo "exit=$?"
rm -rf "packages/config/tmp dir"
```

Expected, in order: `exit=0` and the file now reads `export const x = 1;`; then `ESLint errors in …lint.js` with `no-unused-vars` / `prefer-const` and `exit=2`; then `exit=0`; then `exit=0`.

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md .claude
git commit -m "chore: add agent instructions, permissions and edit hook

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Founding documentation

**Files:**

- Create: `README.md`, `docs/product/brand.md`, `docs/architecture/overview.md`, `docs/guides/local-setup.md`
- Create: `docs/adr/0001-dedicated-api.md` … `docs/adr/0006-fly-io-api-hosting.md`

**Interfaces:**

- Produces: the docs map referenced by `CLAUDE.md` (Task 7). Later batches extend `overview.md` and `local-setup.md`.

- [ ] **Step 1: Write `README.md`**

```markdown
# Glooby

A private, beautiful space to share your reading life with the people you love.

Glooby is a mobile app (iOS and Android) to track the books you want to read, are reading and have
read, build collections with friends, and follow what they read.

## Status

Foundation in progress — see `docs/superpowers/plans/2026-11-28-foundation-roadmap.md`.

## Getting started

Follow [docs/guides/local-setup.md](docs/guides/local-setup.md).

## Repository map

| Path                 | Contents                                                         |
| -------------------- | ---------------------------------------------------------------- |
| `apps/mobile`        | Expo app (from batch 4)                                          |
| `apps/api`           | Hono API (from batch 2)                                          |
| `packages/contracts` | Shared API contract (from batch 2)                               |
| `packages/config`    | Shared TypeScript, ESLint, Prettier configs and dependency rules |
| `docs/`              | Product, architecture, decisions (ADR), guides, specs and plans  |

## Contributing

Every change goes through a pull request with green CI. Commits follow Conventional Commits.
AI agents: read [CLAUDE.md](CLAUDE.md) first.
```

- [ ] **Step 2: Write `docs/product/brand.md`**

Copy section 2 of the spec ("Brand platform") into this file under the title `# Glooby — Brand platform`, keeping the table and the paragraph about code names, and add at the end:

```markdown
## Next steps

The visual identity (palette, typography, mascot illustration, app icon) is designed in
sub-project 2, starting from this platform.
```

- [ ] **Step 3: Write the six ADRs (Matt Pocock format: title + 1–3 sentences, optional sections only when useful)**

`docs/adr/0001-dedicated-api.md`:

```markdown
# Dedicated API instead of a client-to-BaaS architecture

The mobile app talks only to our own API; it never queries the database directly, even though Supabase
would allow it. Recommendations, AI features and secret API keys need server-side code, and a single entry
point keeps business rules in one testable place instead of split between database policies and the client.

## Consequences

Supabase's auto-generated Data API is disabled or locked down. Supabase Auth is the only Supabase service
the app calls directly, to obtain a session token.
```

`docs/adr/0002-typescript-api.md`:

```markdown
# TypeScript for the API

The API is written in TypeScript (Hono on Node) rather than Kotlin/Spring, which the owner knows better. One
language across app and API lets both share the contract package and lets type errors cross the boundary;
the JVM would also cost more to host at our scale.
```

`docs/adr/0003-supabase-managed-db-auth.md`:

```markdown
# Supabase for managed Postgres and Auth

Postgres and authentication are managed by Supabase. The owner has no ops expertise; Supabase gives
Postgres (with pgvector for later recommendations), auth with Apple/Google sign-in, backups and a local
stack, at a predictable price. Leaving it later means moving a standard Postgres database and migrating
auth users.
```

`docs/adr/0004-hono-rpc-client.md`:

```markdown
# Hono RPC client instead of OpenAPI code generation

The mobile app calls the API through Hono's RPC client, whose types are inferred from the API code, rather
than through a client generated from the OpenAPI spec. There is no generation step to forget, and an API
change breaks the mobile type check immediately. The OpenAPI spec is still generated, for documentation.

## Consequences

`apps/mobile` imports the API's `AppType` with `import type` only; dependency-cruiser forbids any runtime
import between apps.
```

`docs/adr/0005-trunk-based-delivery.md`:

```markdown
# Trunk-based development with promotion to production

There is a single long-lived branch, `main`. Every merge deploys to staging; production receives the same
artifact after the owner approves it. A `develop` branch was rejected: for a solo developer with small PRs
it adds synchronization work without adding safety, since the approval gate before production exists
either way.
```

`docs/adr/0006-fly-io-api-hosting.md`:

```markdown
# Fly.io for API hosting

The API runs as a Docker image on Fly.io in the Paris region, next to the Supabase database. Fly.io has no
fixed monthly fee, lets the staging app stop when idle, and deploys an existing image, which matches
promoting the exact staging artifact to production. Railway was the alternative: simpler dashboard, but a
fixed fee and no idle stop.
```

- [ ] **Step 4: Write `docs/architecture/overview.md`**

```markdown
# Architecture overview

Living document: update it in the same PR as any change to the system's shape.

## System map

    Mobile app (Expo) ──HTTPS + JWT──▶ API (Hono, Fly.io) ──▶ Postgres (Supabase)
           │                               ├──▶ LLM provider (later)
           └── sign-in ──▶ Supabase Auth   └──▶ external book catalog (later)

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
```

- [ ] **Step 5: Write `docs/guides/local-setup.md` (v1)**

```markdown
# Local setup

## Prerequisites (macOS)

1. Homebrew, then fnm (Node version manager that reads `.node-version`):

       brew install fnm
       echo 'eval "$(fnm env --use-on-cd --version-file-strategy=recursive)"' >> ~/.zshrc

2. In the repo: `fnm install` (installs the Node version from `.node-version`), then `corepack enable`.
3. GitHub CLI: `brew install gh` and `gh auth login`.

## Install

    git clone https://github.com/aberlose/glooby.git
    cd glooby
    pnpm install

`pnpm install` refuses to run on the wrong Node version and installs the git hooks (Lefthook).

## Everyday commands

| Command           | What it does                |
| ----------------- | --------------------------- |
| `pnpm lint`       | ESLint on every package     |
| `pnpm typecheck`  | TypeScript on every package |
| `pnpm test`       | Tests on every package      |
| `pnpm deps:check` | Module-boundary rules       |
| `pnpm format`     | Prettier on the whole repo  |

Later batches add the API, the database and the mobile app to this guide.
```

- [ ] **Step 6: Verify formatting and commit**

Run: `pnpm format:check`
Expected: PASS (run `pnpm format` first if needed).

```bash
git add README.md docs
git commit -m "docs: add readme, brand platform, founding ADRs, architecture and setup guide

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: GitHub configuration — CI v1, PR template, Dependabot

**Files:**

- Create: `.github/workflows/ci.yml`, `.github/pull_request_template.md`, `.github/dependabot.yml`

**Interfaces:**

- Consumes: root scripts (Task 3).
- Produces: CI job names `checks` and `secret-scan`, made required in Task 10.

- [ ] **Step 1: Write `.github/workflows/ci.yml`**

```yaml
name: ci

on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  checks:
    name: checks
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: pnpm/action-setup@v6
      - uses: actions/setup-node@v7
        with:
          node-version-file: .node-version
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm format:check
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm deps:check
      - run: pnpm test
      - run: pnpm audit --audit-level=high

  secret-scan:
    name: secret-scan
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: gitleaks/gitleaks-action@v3
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- [ ] **Step 2: Write `.github/pull_request_template.md`**

```markdown
## What and why

Closes #

## How it was verified

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm deps:check` pass locally
- [ ] Behaviour checked manually (describe):

## Documentation

- [ ] GLOSSARY.md — updated / not affected
- [ ] ADR — added / not needed
- [ ] docs/architecture — updated / not affected
- [ ] docs/guides (including local-setup.md) — updated / not affected
- [ ] CLAUDE.md files — updated / not affected
```

- [ ] **Step 3: Write `.github/dependabot.yml` (Review Focus 2)**

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    groups:
      npm-minor-and-patch:
        patterns: ['*']
        update-types: [minor, patch]
    ignore:
      # typescript-eslint 8 supports TypeScript < 6.1 only.
      - dependency-name: typescript
        versions: ['>=6.1.0']
      # Expo SDK upgrades are done by hand (spec section 9.3).
      - dependency-name: 'expo'
        update-types: ['version-update:semver-major']
    commit-message:
      prefix: chore
      include: scope

  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
    commit-message:
      prefix: ci
```

- [ ] **Step 4: Validate the YAML files locally**

Run: `pnpm format:check && pnpm exec prettier --check .github`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .github
git commit -m "ci: add checks, secret scan, pr template and dependabot

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Pull request, required checks, merge

**Files:** none.

**Interfaces:**

- Consumes: everything above.
- Produces: merged batch 1 on `main`; required checks `checks` and `secret-scan` on `main`.

- [ ] **Step 1: Run every check locally**

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm deps:check && pnpm test`
Expected: PASS for each.

- [ ] **Step 2: Final review**

Use `mattpocock-skills:code-review` against `main` (standards axis: `CLAUDE.md`; spec axis: this plan and spec sections 6, 7, 8.4, 8.5, 9.1, 9.3). Fix findings with `superpowers:receiving-code-review`.

- [ ] **Step 3: Push the branch and open the PR**

Write the body with `mattpocock-skills:pr`, following `.github/pull_request_template.md`, with `Closes #1`.

```bash
git push -u origin chore/1-repo-bootstrap
gh pr create --base main --title "chore: repo bootstrap and tooling" --body-file /tmp/glooby-pr-1.md
```

- [ ] **Step 4: Wait for CI and make the checks required**

Run: `gh pr checks --watch`
Expected: `checks` and `secret-scan` pass.

Re-apply the whole protection from Task 2 Step 4, this time with required checks:

```bash
gh api -X PUT repos/aberlose/glooby/branches/main/protection --input - <<'EOF'
{
  "required_status_checks": { "strict": true, "contexts": ["checks", "secret-scan"] },
  "enforce_admins": true,
  "required_pull_request_reviews": { "required_approving_review_count": 0 },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false
}
EOF
```

Run: `gh api repos/aberlose/glooby/branches/main/protection --jq '.required_status_checks.contexts'`
Expected: `["checks","secret-scan"]`

- [ ] **Step 5: Verify a fresh clone (Review Focus 4)**

```bash
rm -rf /tmp/glooby-clone && gh repo clone aberlose/glooby /tmp/glooby-clone -- -b chore/1-repo-bootstrap
cd /tmp/glooby-clone && pnpm install && ls .git/hooks | grep -E 'pre-commit|commit-msg|pre-push'
```

Expected: install succeeds and the three hooks are listed.

- [ ] **Step 6: Hand over to the owner**

Tell the owner the PR URL and that it is ready for review. **The owner merges** (squash). The agent does not merge.

- [ ] **Step 7: After the merge, update local `main`**

```bash
cd ~/Documents/Projects/glooby && git switch main && git pull --ff-only
```

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const rules = createRequire(import.meta.url).resolve('@glooby/config/dependency-rules');
const depcruise = fileURLToPath(new URL('../node_modules/.bin/depcruise', import.meta.url));

/**
 * A miniature monorepo, written to a temporary directory for the test run.
 * Each file exists to trigger exactly one rule, or to prove that an allowed import stays allowed.
 */
const project = {
  // Target of the cross-app imports below.
  'apps/api/app.ts': 'export type AppType = { ok: true };\nexport const app = { ok: true };\n',
  // Allowed: mobile may import types from the API.
  'apps/mobile/types.ts':
    "import type { AppType } from '../api/app';\nexport type Client = AppType;\n",
  // no-runtime-imports-between-apps
  'apps/mobile/runtime.ts': "import { app } from '../api/app';\nexport const leaked = app;\n",
  // packages-never-depend-on-apps
  'packages/lib/index.ts':
    "import { app } from '../../apps/api/app';\nexport const leaked = app;\n",
  // api-repository-is-the-bottom-layer: a repository importing its service.
  'apps/api/src/modules/books/books.service.ts': 'export const listBooks = (): string[] => [];\n',
  'apps/api/src/modules/books/books.repository.ts':
    "import { listBooks } from './books.service';\nexport const findBooks = listBooks;\n",
  // api-modules-talk-through-services: a module reaching into another module's repository.
  'apps/api/src/modules/feed/feed.service.ts':
    "import { findBooks } from '../books/books.repository';\nexport const feed = findBooks;\n",
  // contracts-depend-only-on-zod: zod is allowed; lodash, a Node built-in and another package are not.
  'packages/contracts/package.json':
    '{ "name": "contracts", "dependencies": { "zod": "*", "lodash": "*" } }\n',
  'packages/contracts/node_modules/zod/package.json': '{ "name": "zod", "main": "index.js" }\n',
  'packages/contracts/node_modules/zod/index.js': 'module.exports = {};\n',
  'packages/contracts/node_modules/lodash/package.json':
    '{ "name": "lodash", "main": "index.js" }\n',
  'packages/contracts/node_modules/lodash/index.js': 'module.exports = {};\n',
  'packages/other/index.ts': 'export const other = 1;\n',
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

let root;

before(() => {
  root = mkdtempSync(join(tmpdir(), 'glooby-boundaries-'));
  for (const [path, content] of Object.entries(project)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
});

after(() => {
  rmSync(root, { recursive: true, force: true });
});

function violations() {
  const result = spawnSync(
    depcruise,
    ['apps', 'packages', '--config', rules, '--output-type', 'json'],
    { cwd: root, encoding: 'utf8' },
  );
  const report = JSON.parse(result.stdout);
  return report.summary.violations.map((v) => `${v.rule.name}: ${v.from} -> ${v.to}`).sort();
}

test('each boundary violation is reported, and only those', () => {
  assert.deepEqual(violations(), [
    'api-modules-talk-through-services: apps/api/src/modules/feed/feed.service.ts -> apps/api/src/modules/books/books.repository.ts',
    'api-repository-is-the-bottom-layer: apps/api/src/modules/books/books.repository.ts -> apps/api/src/modules/books/books.service.ts',
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> fs',
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> packages/contracts/node_modules/lodash/index.js',
    'contracts-depend-only-on-zod: packages/contracts/src/index.ts -> packages/other/index.ts',
    'no-runtime-imports-between-apps: apps/mobile/runtime.ts -> apps/api/app.ts',
    'packages-never-depend-on-apps: packages/lib/index.ts -> apps/api/app.ts',
  ]);
});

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
    'contracts-depend-only-on-zod: packages/contracts/index.ts -> fs',
    'contracts-depend-only-on-zod: packages/contracts/index.ts -> packages/contracts/node_modules/lodash/index.js',
    'contracts-depend-only-on-zod: packages/contracts/index.ts -> packages/other/index.ts',
    'no-runtime-imports-between-apps: apps/mobile/runtime.ts -> apps/api/app.ts',
    'packages-never-depend-on-apps: packages/lib/index.ts -> apps/api/app.ts',
  ]);
});

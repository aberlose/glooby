import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// One fixture file per behaviour; they share a single tsconfig.json and eslint.config.js.
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const run = (bin, args) =>
  spawnSync('pnpm', ['exec', bin, ...args], { cwd: fixtures, encoding: 'utf8' });

/** Type-checks every fixture once and returns tsc's diagnostics. */
const typeCheck = () => run('tsc', ['-p', '.']).stdout;

test('valid code type-checks with the base tsconfig', () => {
  const output = typeCheck();
  assert.match(output, /^unchecked-index\.ts\(/m, `tsc did not run as expected:\n${output}`);
  assert.doesNotMatch(output, /^valid\.ts\(/m, output);
});

test('unchecked index access is a type error', () => {
  assert.match(typeCheck(), /^unchecked-index\.ts\(.*possibly 'undefined'/m);
});

test('floating promises are lint errors', () => {
  const result = run('eslint', ['floating-promise.ts']);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /@typescript-eslint\/no-floating-promises/);
});

test('type-only imports must use `import type`', () => {
  const result = run('eslint', ['type-imports.ts']);
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /@typescript-eslint\/consistent-type-imports/);
});

test('valid code passes lint', () => {
  const result = run('eslint', ['valid.ts']);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

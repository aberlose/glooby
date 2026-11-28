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

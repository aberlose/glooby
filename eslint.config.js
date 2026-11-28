import { createConfig } from '@glooby/config/eslint';

export default createConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['apps/**', 'packages/**'],
});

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
      comment: 'npm packages and Node built-ins other than zod are forbidden in the contract.',
      severity: 'error',
      from: { path: '^packages/contracts/src/', pathNot: '\\.test\\.ts$' },
      to: {
        dependencyTypes: ['npm', 'npm-dev', 'npm-peer', 'npm-optional', 'npm-no-pkg', 'core'],
        pathNot: '/zod/',
      },
    },
    {
      name: 'contracts-depend-only-on-zod',
      comment: 'Other workspace packages are forbidden in the contract too.',
      severity: 'error',
      from: { path: '^packages/contracts/src/', pathNot: '\\.test\\.ts$' },
      to: { path: '^packages/', pathNot: '^packages/contracts/' },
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
    // node_modules is not excluded: npm targets must stay in the graph for the contracts rule;
    // doNotFollow already stops dependency-cruiser from descending into them.
    exclude: { path: '(^|/)(dist|coverage|\\.turbo|test/fixtures)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.cjs', '.mjs', '.json'],
    },
  },
};

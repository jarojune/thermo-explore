/**
 * Layering rules from docs/architecture.md §2:
 *   core    → nothing
 *   runtime → core
 *   ui      → core, runtime
 *   site    → ui, core (registries at build time), runtime
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  forbidden: [
    {
      name: 'core-is-pure',
      comment: 'packages/core must not depend on any other workspace package.',
      severity: 'error',
      from: { path: '^packages/core/' },
      to: { path: '^(packages/(runtime|ui)|apps)/' },
    },
    {
      name: 'core-has-no-runtime-deps',
      comment:
        'packages/core must not import third-party packages other than @simengr/* (keeps it portable and auditable).',
      severity: 'error',
      from: { path: '^packages/core/src/', pathNot: '\\.test\\.ts$' },
      to: {
        // The @simengr packages are the one exception: the shared foundation lives there.
        pathNot: '/node_modules/@simengr/',
        dependencyTypes: [
          'npm',
          'npm-dev',
          'npm-optional',
          'npm-peer',
          'npm-no-pkg',
          'npm-unknown',
        ],
      },
    },
    {
      name: 'runtime-only-core',
      severity: 'error',
      from: { path: '^packages/runtime/' },
      to: { path: '^(packages/ui|apps)/' },
    },
    {
      name: 'ui-not-site',
      severity: 'error',
      from: { path: '^packages/ui/' },
      to: { path: '^apps/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      // astro:* are virtual modules provided by Astro at build time
      to: { couldNotResolve: true, pathNot: '^astro:' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Not node_modules: excluding it would hide every npm import from core-has-no-runtime-deps.
    exclude: { path: '^apps/[^/]+/(dist|\\.astro)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'default'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.astro'],
    },
  },
};

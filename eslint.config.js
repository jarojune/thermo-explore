import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.astro/**', '**/coverage/**', '**/*.astro'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly', __dirname: 'readonly' },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // The physics core must stay pure: no DOM, no timers, no randomness that is not seeded.
    files: ['packages/core/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'packages/core must not touch the DOM.' },
        { name: 'document', message: 'packages/core must not touch the DOM.' },
        { name: 'setTimeout', message: 'packages/core must not schedule work.' },
        { name: 'setInterval', message: 'packages/core must not schedule work.' },
        { name: 'requestAnimationFrame', message: 'packages/core must not schedule work.' },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Use a seeded Rng from numerics/rng so results are reproducible.',
        },
      ],
    },
  },
);

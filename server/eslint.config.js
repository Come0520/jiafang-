// ESLint v9 Flat Config for TypeScript (server)
// Migrated from legacy .eslintrc.js and .eslintignore
// - Uses @eslint/js recommended
// - Uses eslint-plugin-import recommended
// - Parses TypeScript via @typescript-eslint/parser

const js = require('@eslint/js');
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const importPlugin = require('eslint-plugin-import');

module.exports = [
  // Base JS recommended rules
  js.configs.recommended,
  // Import plugin loaded (rules configured below as needed)
  // TypeScript files
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        // Node globals
        process: 'readonly',
        require: 'readonly',
        module: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        console: 'readonly',
        // Timers
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        queueMicrotask: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      import: importPlugin,
    },
    rules: {
      // Delegate unused vars checking to TS plugin to avoid duplicates
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'no-console': 'warn',
    },
    settings: {
      // Basic resolver for Node/TS extensions
      'import/resolver': {
        node: { extensions: ['.js', '.ts'] },
      },
    },
  },
  // Jest globals for tests to avoid no-undef without extra plugins
  {
    files: ['tests/**/*.ts'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        jest: 'readonly',
      },
    },
  },
  // Ignored paths (migrated from .eslintignore)
  {
    ignores: ['dist', 'coverage', 'node_modules'],
  },
];
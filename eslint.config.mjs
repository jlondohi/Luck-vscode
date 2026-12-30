import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['out/', 'node_modules/', '.tools/', '.vscode-test/'] },
  {
    files: ['src/**/*.ts', 'test/**/*.ts'],
    extends: [...tseslint.configs.strictTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }
    },
    rules: {
      eqeqeq: 'error',
      'no-console': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'default', format: ['camelCase'] },
        { selector: 'import', format: ['camelCase', 'PascalCase'] },
        { selector: 'typeLike', format: ['PascalCase'] },
        { selector: 'objectLiteralProperty', modifiers: ['requiresQuotes'], format: null },
        { selector: 'objectLiteralProperty', format: null }
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }]
    }
  },
  {
    // The scripts and the one of the form are not part of the TypeScript project, so only the rules without types apply.
    files: ['scripts/**/*.mjs', 'media/**/*.js'],
    extends: [...tseslint.configs.strict, ...tseslint.configs.stylistic],
    rules: { eqeqeq: 'error' }
  },
  {
    // Everything outside the extension layer stays testable without VS Code.
    files: ['src/cli/**/*.ts', 'src/summary/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', 'vscode'] }
  }
);

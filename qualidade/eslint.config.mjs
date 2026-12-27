/**
 * Lint do construtor. O que já passava dos limites está em `excecoes.json`: a lista só
 * encolhe. Depois de arrumar um caso, rode `npm run lint:enxugar`.
 */
import path from 'node:path';
import { defineConfig, globalIgnores } from 'eslint/config';
import hooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const contagem = { skipBlankLines: true, skipComments: true };

export default defineConfig([
  globalIgnores(['node_modules/**', 'dist/**', 'conjuntos/**', 'mapas/**', 'testes/**']),
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    plugins: { 'react-hooks': hooks },
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: path.resolve(import.meta.dirname, '..'),
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'max-lines': ['error', { max: 500 }],
      'max-lines-per-function': ['error', { max: 60, ...contagem }],
      complexity: ['error', 10],
      'max-depth': ['error', 2],
    },
  },
]);

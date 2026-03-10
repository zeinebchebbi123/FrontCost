// eslint.config.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all
});

export default [
  // Ignorer les dossiers générés / projets
  {
    ignores: ['projects/**/*', 'dist/**', 'node_modules/**', '.angular/**']
  },

  // Configs recommandées pour les fichiers TypeScript (.ts)
  ...compat
    .extends(
      'eslint:recommended',
      'plugin:@typescript-eslint/recommended',
      'plugin:@angular-eslint/recommended',
      'plugin:@angular-eslint/template/process-inline-templates'
    )
    .map((config) => ({
      ...config,
      files: ['**/*.ts']
    })),

  // Règles spécifiques Angular pour les composants/directives (selectors)
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],

      // Désactive la règle prefer-inject (constructor injection autorisé)
      '@angular-eslint/prefer-inject': 'off'
    }
  },

  // Configs pour les templates HTML
  ...compat.extends('plugin:@angular-eslint/template/recommended').map((config) => ({
    ...config,
    files: ['**/*.html']
  })),

  // Règles pour les fichiers HTML (tu peux en ajouter plus tard)
  {
    files: ['**/*.html'],
    rules: {}
  }
];

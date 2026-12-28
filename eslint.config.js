import js from '@eslint/js'
import globals from 'globals'

const rules = {
  ...js.configs.recommended.rules,
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
  'no-constant-condition': ['error', { checkLoops: false }],
}

export default [
  {
    files: [
      'web/**/*.js',
      'tools/**/*.mjs',
      'tests/**/*.mjs',
      'examples/**/*.mjs',
      'vite.config.js',
      'eslint.config.js',
    ],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules,
  },
]

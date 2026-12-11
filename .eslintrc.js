module.exports = {
  env: {
    node: true,
    jest: true,
    es2021: true
  },
  extends: ['airbnb-base', 'prettier', 'plugin:prettier/recommended', 'plugin:jest/recommended'],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 12,
    sourceType: 'module'
  },
  plugins: ['@typescript-eslint', 'lodash', 'jest', 'import'],
  rules: {
    'no-use-before-define': 'off',
    'no-promise-executor-return': 'off',
    '@typescript-eslint/no-use-before-define': ['error'],
    'no-unused-vars': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'import/prefer-default-export': 'off',
    'no-shadow': 'off',
    '@typescript-eslint/no-shadow': ['error'],
    'import/no-unresolved': [
      'error',
      {
        ignore: ['^@/'],
        caseSensitive: false,
        commonjs: true
      }
    ],
    'import/extensions': [
      'error',
      'never',
      {
        ignorePackages: true
      }
    ],
    // tree shake lodash
    'lodash/import-scope': 0
  },
  globals: {
    chrome: true,
    ExtensionWindow: true
  },
  settings: {
    'import/resolver': {
      node: {
        paths: ['src'],
        extensions: ['.js', '.jsx', '.ts', '.tsx', '.d.ts']
      }
    }
  }
};

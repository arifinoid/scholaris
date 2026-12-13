const reactNativeConfig = require('@react-native/eslint-config/flat');

module.exports = [
  ...reactNativeConfig,
  {
    ignores: [
      'node_modules/',
      'dist/',
      '.expo/',
      'web-build/',
      'coverage/',
      'babel.config.js',
      'metro.config.js',
      'jest.config.js',
      'jest.setup.js',
      'prettier.config.js',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // gluestack-ui v1 relies on `any` in several styled-component typings.
      '@typescript-eslint/no-explicit-any': 'warn',
      'react-native/no-inline-styles': 'off',
      'react-native/no-color-literals': 'off',
      'eslint-comments/no-unused-disable': 'off',
      // `void promise` is used deliberately for fire-and-forget handlers.
      'no-void': ['warn', { allowAsStatement: true }],
      // React Navigation render props (tabBarIcon) are render functions.
      'react/no-unstable-nested-components': ['warn', { allowAsProps: true }],
    },
  },
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    rules: {
      'prettier/prettier': 'off',
    },
  },
];

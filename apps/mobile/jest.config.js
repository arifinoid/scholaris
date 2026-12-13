/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  // Same whitelist as the jest-expo preset, plus `.bun` so Bun's isolated
  // install layout (`node_modules/.bun/<pkg>/node_modules/<pkg>`) still matches
  // and the ESM `@react-native/jest-preset` setup gets transformed.
  transformIgnorePatterns: [
    '/node_modules/(?!(\\.bun|react-native|@react-native|@react-native-community|@react-native-aria|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|@gluestack-ui|@gluestack-style|@legendapp|i18next|react-i18next|@tanstack|zustand))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'],
  testMatch: ['<rootDir>/__tests__/**/*.test.{ts,tsx}', '<rootDir>/src/**/*.test.{ts,tsx}'],
};

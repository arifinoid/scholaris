// Expo Metro config. Web support (react-native-web) is enabled by default in
// SDK 54+; `@expo/metro-runtime` is imported from the app entrypoint.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

module.exports = config;

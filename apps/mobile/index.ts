import '@expo/metro-runtime';

import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also sets up the environment appropriately for Expo Go and production
// builds, on native and on web.
registerRootComponent(App);

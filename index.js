/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

if (__DEV__) {
  // Spike-only service for lock-screen commands; epic 4 builds the real one.
  require('./src/adapters/player/SpikePlayer').registerSpikePlaybackService();
}

AppRegistry.registerComponent(appName, () => App);

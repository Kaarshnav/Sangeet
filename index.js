/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { registerPlaybackService } from './src/adapters/player/RntpPlayerEngine';

// Lock-screen and headphone commands reach the PlayerEngine through this service (AD-4).
registerPlaybackService();

AppRegistry.registerComponent(appName, () => App);

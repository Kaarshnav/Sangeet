import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppRoot } from './src/ui/AppRoot';

/**
 * Release builds open the real app. Debug builds open the spike harness, whose
 * first tab is the real app; because `__DEV__` is a build-time constant, the
 * spike modules are dropped from the Release bundle.
 */
function Root() {
  if (__DEV__) {
    const { SpikeApp } = require('./src/spikes/SpikeApp');
    return <SpikeApp />;
  }
  return <AppRoot />;
}

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="default" />
      <Root />
    </SafeAreaProvider>
  );
}

export default App;

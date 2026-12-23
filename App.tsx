import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/**
 * Epic 1 has no finished screens (epic 3). Debug builds open the spike
 * harness; Release builds show a plain placeholder and, because `__DEV__` is
 * a build-time constant, the spike modules are dropped from the bundle.
 */
function Root() {
  if (__DEV__) {
    const { SpikeApp } = require('./src/spikes/SpikeApp');
    return <SpikeApp />;
  }
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Sangeet</Text>
    </View>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <Root />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 34, fontWeight: '700', color: '#1C1B1F' },
});

export default App;

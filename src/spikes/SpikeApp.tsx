import { useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppRoot } from '../ui/AppRoot';
import { DbSpike } from './DbSpike';
import { PlaybackSpike } from './PlaybackSpike';
import { ScanSpike } from './ScanSpike';

const TABS = {
  App: AppRoot,
  Playback: PlaybackSpike,
  'Tags and scan': ScanSpike,
  Database: DbSpike,
} as const;

type TabName = keyof typeof TABS;

/** Debug-only spike entry. Not imported in Release builds (see App.tsx). */
export function SpikeApp() {
  const [tab, setTab] = useState<TabName>('App');
  const Screen = TABS[tab];
  return (
    <SafeAreaView style={styles.flex}>
      <View style={styles.tabs}>
        {(Object.keys(TABS) as TabName[]).map(name => (
          <TouchableOpacity
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: tab === name }}
            onPress={() => setTab(name)}
          >
            <Text style={[styles.tab, tab === name && styles.active]}>
              {name}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <Screen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFFFFF' },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  tab: { color: '#6B6460', fontSize: 16 },
  active: { color: '#C93A22', fontWeight: '700' },
});

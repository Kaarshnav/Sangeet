import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import type { PlaybackNotice } from '../../domain/services/playbackSignals';
import { useTheme } from '../theme';

const SHOW_MS = 4000;

/** Top-of-screen toast for playback messages, e.g. a skipped file (E04-REQ-19). */
export function PlaybackToast({ notice }: { notice?: PlaybackNotice }) {
  const theme = useTheme();
  const current = useSyncExternalStore(
    notice?.subscribe ?? noSubscribe,
    notice?.getSnapshot ?? noSnapshot,
  );
  useEffect(() => {
    if (!current) {
      return;
    }
    AccessibilityInfo.announceForAccessibility(current.text);
    const timer = setTimeout(() => notice?.clear(), SHOW_MS);
    return () => clearTimeout(timer);
  }, [current, notice]);
  if (!current) {
    return null;
  }
  return (
    <View
      pointerEvents="none"
      testID="playback-toast"
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: theme.ink }]}
    >
      <Text style={[styles.text, { color: theme.page }]}>{current.text}</Text>
    </View>
  );
}

const noSubscribe = () => () => {};
const noSnapshot = () => null;

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: { fontSize: 15, fontWeight: '600' },
});

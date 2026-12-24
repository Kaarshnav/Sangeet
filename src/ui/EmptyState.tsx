import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MIN_TOUCH, useTheme, type Theme } from './theme';

export const FILES_FALLBACK_NOTE =
  "Couldn't open Files. Open it yourself and look under On My iPhone › Sangeet.";

interface Props {
  /** 'unsupported' = files exist but none can be played (REQ-22). */
  variant: 'empty' | 'unsupported';
  /** Resolves false when the Files app cannot be opened (REQ-24). */
  onOpenFiles: () => Promise<boolean>;
}

function Mark({ theme }: { theme: Theme }) {
  // Decorative: hidden from VoiceOver (REQ-27).
  return (
    <View
      testID="empty-mark"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, { backgroundColor: theme.brand }]}
    >
      <Text style={styles.markGlyph}>♪</Text>
    </View>
  );
}

function Way(props: {
  theme: Theme;
  index: number;
  glyph: string;
  name: string;
  text: string;
}) {
  const { theme, index, glyph, name, text } = props;
  return (
    <View
      accessible
      accessibilityLabel={`Option ${index} of 2. ${name}. ${text}`}
      style={styles.way}
    >
      <View style={[styles.badge, { backgroundColor: theme.card }]}>
        <Text style={[styles.glyph, { color: theme.primary }]}>{glyph}</Text>
      </View>
      <Text style={[styles.wayText, { color: theme.ink }]}>
        <Text style={styles.bold}>{name}</Text>
        {`: ${text}`}
      </Text>
    </View>
  );
}

/** Empty state and "No supported music found" (EXPERIENCE.md, empty-state). */
export function EmptyState({ variant, onOpenFiles }: Props) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const unsupported = variant === 'unsupported';

  const open = async () => {
    setFailed(!(await onOpenFiles()));
  };

  return (
    <ScrollView
      testID="empty-state"
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
    >
      <Mark theme={theme} />
      <Text
        accessibilityRole="header"
        style={[styles.headline, { color: theme.ink }]}
      >
        {unsupported ? 'No supported music found' : 'Add your music to Sangeet'}
      </Text>
      <Text style={[styles.promise, { color: theme.inkSecondary }]}>
        {unsupported
          ? "Sangeet found files it can't play. It plays MP3, M4A and FLAC."
          : 'Play the songs stored on your iPhone. No account, no internet.'}
      </Text>

      <Text
        accessibilityRole="header"
        style={[styles.section, { color: theme.ink }]}
      >
        Send songs to your iPhone
      </Text>
      <Way
        theme={theme}
        index={1}
        glyph="◎"
        name="AirDrop"
        text="Send songs from a Mac or iPhone."
      />
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.or, { color: theme.inkSecondary }]}
      >
        or
      </Text>
      <Way
        theme={theme}
        index={2}
        glyph="▭"
        name="Mac with a cable"
        text="Drag songs in through Finder."
      />

      <Text
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.arrow, { color: theme.inkSecondary }]}
      >
        ↓
      </Text>
      <View
        accessible
        accessibilityLabel="Copy into the Sangeet folder: Files, On My iPhone, Sangeet"
        style={[
          styles.destination,
          { backgroundColor: theme.card, borderColor: theme.hairline },
        ]}
      >
        <Text style={[styles.wayText, { color: theme.ink }]}>
          <Text style={styles.bold}>Copy into the Sangeet folder</Text>
          {': Files › On My iPhone › Sangeet'}
        </Text>
      </View>

      {failed ? (
        <Text
          testID="files-fallback"
          accessibilityRole="alert"
          style={[styles.note, { color: theme.ink }]}
        >
          {FILES_FALLBACK_NOTE}
        </Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Files app"
          onPress={open}
          style={[styles.button, { backgroundColor: theme.primary }]}
        >
          <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
            Open Files app
          </Text>
        </Pressable>
      )}

      <Text style={[styles.formats, { color: theme.inkSecondary }]}>
        {unsupported
          ? 'Not supported: OGG, WMA, Opus'
          : 'Plays MP3, M4A and FLAC'}
      </Text>
    </ScrollView>
  );
}

/** The last scan failed and nothing is known about the library: say so, offer Retry. */
export function ScanErrorScreen({ onRetry }: { onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View
      testID="scan-error"
      style={[styles.scanning, { backgroundColor: theme.page }]}
    >
      <Text
        accessibilityRole="alert"
        style={[styles.headline, { color: theme.ink }]}
      >
        Couldn't scan your music
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry"
        onPress={onRetry}
        style={[styles.button, { backgroundColor: theme.primary }]}
      >
        <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
          Retry
        </Text>
      </Pressable>
    </View>
  );
}

/** Scan with no songs found yet (REQ-21). */
export function ScanningScreen({
  progress,
}: {
  /** Given once a scan has run over a second (REQ-10). */
  progress?: { done: number; total: number } | null;
}) {
  const theme = useTheme();
  return (
    <View
      testID="scanning-screen"
      accessible
      accessibilityLabel="Scanning your music. Songs will appear as they're found."
      style={[styles.scanning, { backgroundColor: theme.page }]}
    >
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={[styles.headline, { color: theme.ink }]}>
        Scanning your music…
      </Text>
      <Text style={[styles.promise, { color: theme.inkSecondary }]}>
        Songs will appear as they're found.
      </Text>
      {progress ? (
        <Text
          testID="scan-progress"
          accessibilityLiveRegion="polite"
          style={[styles.promise, { color: theme.inkSecondary }]}
        >
          {progress.total > 0
            ? `Scanning ${progress.done} of ${progress.total}`
            : 'Looking for songs…'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  scanning: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markGlyph: { color: '#FFFFFF', fontSize: 36 },
  headline: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  promise: { fontSize: 17, textAlign: 'center' },
  section: { fontSize: 17, fontWeight: '600', marginTop: 12 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 20 },
  wayText: { fontSize: 17, flexShrink: 1 },
  bold: { fontWeight: '700' },
  or: { fontSize: 15 },
  arrow: { fontSize: 24 },
  destination: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    alignSelf: 'stretch',
  },
  button: {
    minHeight: MIN_TOUCH,
    borderRadius: 999,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonText: { fontSize: 17, fontWeight: '600' },
  note: { fontSize: 15, textAlign: 'center', marginTop: 8 },
  formats: { fontSize: 15, textAlign: 'center', marginTop: 4 },
});

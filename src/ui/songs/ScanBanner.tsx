import { StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme';

export const SCAN_BANNER_COPY =
  "Scanning your music… songs appear as they're found.";

/** Top-of-content banner while a scan runs; cached songs stay visible (REQ-24). */
export function ScanBanner({
  progress,
}: {
  progress: { done: number; total: number } | null;
}) {
  const theme = useTheme();
  return (
    <>
      <Text
        testID="scan-banner"
        accessibilityLiveRegion="polite"
        style={[
          styles.banner,
          { color: theme.inkSecondary, backgroundColor: theme.card },
        ]}
      >
        {SCAN_BANNER_COPY}
      </Text>
      {progress ? (
        <Text
          testID="scan-progress"
          accessibilityLiveRegion="polite"
          style={[styles.progress, { color: theme.inkSecondary }]}
        >
          {`Scanning ${progress.done} of ${progress.total}`}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  banner: { fontSize: 15, paddingHorizontal: 16, paddingVertical: 10 },
  progress: { fontSize: 13, paddingHorizontal: 16, paddingBottom: 6 },
});

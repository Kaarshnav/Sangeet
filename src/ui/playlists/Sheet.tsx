import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

/**
 * A bottom sheet over the current screen with a dimmed scrim. It is a plain
 * overlay, not a Modal, so it can sit inside the Now Playing modal as well as
 * the app shell (a second Modal cannot present over the first on iOS).
 */
export function Sheet({
  testID,
  fullHeight = false,
  onDismiss,
  children,
}: {
  testID: string;
  fullHeight?: boolean;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      accessibilityViewIsModal
      onAccessibilityEscape={onDismiss}
      style={styles.fill}
      pointerEvents="box-none"
    >
      <Pressable
        testID={`${testID}-scrim`}
        accessible={false}
        onPress={onDismiss}
        style={styles.scrim}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={styles.fill}
      >
        <View
          style={[
            styles.panel,
            fullHeight && styles.full,
            { backgroundColor: theme.page },
          ]}
        >
          <SafeAreaView
            style={fullHeight ? styles.grow : undefined}
            edges={fullHeight ? ['top', 'bottom'] : ['bottom']}
          >
            {children}
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  panel: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  grow: { flex: 1 },
  full: { height: '94%', maxHeight: '94%' },
});

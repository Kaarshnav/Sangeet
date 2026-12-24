import {
  ActionSheetIOS,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MIN_TOUCH, useTheme } from '../theme';

interface Props {
  /** Home shows the mark and name; other screens a Home button and the title. */
  isHome: boolean;
  title: string;
  onHome: () => void;
  /** On an album or artist page: the left button goes back instead of Home. */
  onBack?: () => void;
  onSettings?: () => void;
  onRescan: () => void;
  onOpenFiles: () => void;
}

/** The equalizer slot is reserved for v2 and not rendered (REQ-05). */
export function TopBar({
  isHome,
  title,
  onHome,
  onBack,
  onSettings,
  onRescan,
  onOpenFiles,
}: Props) {
  const theme = useTheme();
  const openMenu = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: ['Rescan library', 'Open Sangeet folder in Files', 'Cancel'],
        cancelButtonIndex: 2,
        userInterfaceStyle: theme.dark ? 'dark' : 'light',
      },
      i => {
        if (i === 0) {
          onRescan();
        } else if (i === 1) {
          onOpenFiles();
        }
      },
    );
  return (
    <View testID="top-bar" style={styles.bar}>
      {isHome ? (
        <View style={styles.left} accessibilityRole="header">
          <View
            style={[styles.mark, { backgroundColor: theme.brand }]}
            accessibilityElementsHidden
          >
            <Text style={styles.markGlyph}>♪</Text>
          </View>
          <Text style={[styles.title, { color: theme.ink }]}>Sangeet</Text>
        </View>
      ) : (
        <View style={styles.left}>
          <Pressable
            testID={onBack ? 'back-button' : 'home-button'}
            accessibilityRole="button"
            accessibilityLabel={onBack ? 'Back' : 'Home'}
            onPress={onBack ?? onHome}
            style={styles.icon}
          >
            <Text style={[styles.glyph, { color: theme.primary }]}>‹</Text>
          </Pressable>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: theme.ink }]}
          >
            {title}
          </Text>
        </View>
      )}
      <View style={styles.right}>
        <Pressable
          testID="settings-button"
          accessibilityRole="button"
          accessibilityLabel="Settings"
          disabled={!onSettings}
          accessibilityState={{ disabled: !onSettings }}
          onPress={onSettings}
          style={styles.icon}
        >
          <Text style={[styles.glyph, { color: theme.ink }]}>⚙</Text>
        </Pressable>
        <Pressable
          testID="menu-button"
          accessibilityRole="button"
          accessibilityLabel="More"
          onPress={openMenu}
          style={styles.icon}
        >
          <Text style={[styles.glyph, { color: theme.ink }]}>⋯</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  left: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 4 },
  right: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', flexShrink: 1 },
  icon: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 26 },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginLeft: 8,
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markGlyph: { color: '#FFFFFF', fontSize: 18 },
});

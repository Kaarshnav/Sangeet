import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { fileUrl } from '../../domain/paths';
import { useTheme } from '../theme';

/** Fixed-size cover; a placeholder tile while missing or failed, so rows never move (REQ-21). */
export function Cover({
  artPath,
  size = 48,
  radius = 8,
}: {
  artPath: string | null;
  size?: number;
  radius?: number;
}) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  // A recycled list row gets a new cover: forget the old failure.
  useEffect(() => setFailed(false), [artPath]);
  const box = { width: size, height: size, borderRadius: radius };
  if (artPath && !failed) {
    return (
      <Image
        testID="cover-image"
        accessible={false}
        source={{
          uri: artPath.startsWith('file://') ? artPath : fileUrl(artPath),
        }}
        onError={() => setFailed(true)}
        style={[box, { backgroundColor: theme.hairline }]}
      />
    );
  }
  return (
    <View
      testID="cover-placeholder"
      accessible={false}
      style={[box, styles.tile, { backgroundColor: theme.brand }]}
    >
      <Text style={[styles.glyph, { fontSize: Math.round(size * 0.42) }]}>
        ♪
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
  glyph: { color: '#FFFFFF' },
});

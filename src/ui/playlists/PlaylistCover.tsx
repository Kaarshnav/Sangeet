import { StyleSheet, View } from 'react-native';
import { Cover } from '../songs/Cover';
import { useTheme } from '../theme';

/** 2x2 collage of the first four available songs; grey tiles when fewer (E05-REQ-02, 14). */
export function PlaylistCover({
  collage,
  size = 48,
  radius = 8,
}: {
  collage: (string | null)[];
  size?: number;
  radius?: number;
}) {
  const theme = useTheme();
  const tile = size / 2;
  return (
    <View
      testID="playlist-cover"
      accessible={false}
      style={[
        styles.grid,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: theme.hairline,
        },
      ]}
    >
      {[0, 1, 2, 3].map(i =>
        i < collage.length ? (
          <Cover key={i} artPath={collage[i]} size={tile} radius={0} />
        ) : (
          <View
            key={i}
            testID="collage-empty"
            style={{ width: tile, height: tile }}
          />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden' },
});

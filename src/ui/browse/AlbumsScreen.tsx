import { FlashList } from '@shopify/flash-list';
import { StyleSheet, View } from 'react-native';
import type { Album } from '../../domain/services/browse';
import { AlbumCard, gridStyles, useCoverEdge } from './AlbumGrid';

/** Library > Albums: two-column grid of covers (REQ-25). */
export function AlbumsScreen({
  albums,
  onOpen,
}: {
  albums: Album[];
  onOpen: (key: string) => void;
}) {
  const size = useCoverEdge();
  return (
    <View testID="albums" style={styles.flex}>
      <FlashList
        data={albums}
        numColumns={2}
        keyExtractor={a => a.key}
        contentContainerStyle={{ paddingHorizontal: gridStyles.side / 2 }}
        renderItem={({ item }) => (
          <View style={styles.cell}>
            <AlbumCard album={item} size={size} onPress={onOpen} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cell: { alignItems: 'center' },
});

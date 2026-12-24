import { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import {
  displayAlbum,
  displayArtist,
  displayTitle,
  formatDuration,
  songLabel,
} from '../../domain/services/songs';
import { useTheme } from '../theme';
import { Cover } from './Cover';
import { useUnplayable } from './UnplayableContext';
import { PulseBars } from './PulseBars';
import { useSongMenu } from './SongMenuContext';

interface Props {
  song: LibrarySong;
  current: boolean;
  playing: boolean;
  onPress: (trackId: string) => void;
  /** Second line: the artist (Songs, compilations) or the album (artist page). */
  subline?: 'artist' | 'album';
  /** Search results: say and show that this row is a song. */
  typed?: boolean;
}

/** One VoiceOver element per row (REQ-53); wraps to two lines at large text (REQ-54). */
export const SongRow = memo(function Row({
  song,
  current,
  playing,
  onPress,
  subline = 'artist',
  typed = false,
}: Props) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const lines = fontScale > 1.3 ? 2 : 1;
  const grey = song.available ? 1 : 0.45;
  const failed = useUnplayable().has(song.trackId);
  const menu = useSongMenu();
  const canQueue = !!menu && song.available;
  return (
    <Pressable
      testID="song-row"
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${typed ? 'Song: ' : ''}${songLabel(song, current)}${
        failed ? ', could not be played' : ''
      }`}
      accessibilityState={{ selected: current, disabled: !song.available }}
      onPress={() => onPress(song.trackId)}
      onLongPress={canQueue ? () => menu(song) : undefined}
      accessibilityActions={
        canQueue ? [{ name: 'queue', label: 'Play next or add to queue' }] : []
      }
      onAccessibilityAction={() => (canQueue ? menu(song) : undefined)}
      style={[styles.row, { borderBottomColor: theme.hairline }]}
    >
      <View style={{ opacity: grey }}>
        <Cover artPath={song.artPath} />
      </View>
      <View style={styles.text}>
        <Text
          numberOfLines={lines}
          style={[
            styles.title,
            { color: current ? theme.primary : theme.ink, opacity: grey },
          ]}
        >
          {displayTitle(song)}
        </Text>
        <Text
          numberOfLines={lines}
          style={[styles.sub, { color: theme.inkSecondary, opacity: grey }]}
        >
          {typed ? 'Song \u00B7 ' : ''}
          {subline === 'album' ? displayAlbum(song) : displayArtist(song)}
        </Text>
        {song.available ? null : (
          <Text
            testID="unavailable-label"
            style={[styles.sub, { color: theme.critical }]}
          >
            Unavailable
          </Text>
        )}
      </View>
      {failed ? (
        <Text
          testID="unplayable-icon"
          accessible={false}
          style={[styles.warning, { color: theme.critical }]}
        >
          {'\u26A0'}
        </Text>
      ) : null}
      {current ? <PulseBars playing={playing} color={theme.primary} /> : null}
      <Text
        style={[styles.duration, { color: theme.inkSecondary, opacity: grey }]}
      >
        {formatDuration(song.durationMs)}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  sub: { fontSize: 15 },
  warning: { fontSize: 17 },
  duration: { fontSize: 15, fontVariant: ['tabular-nums'] },
});

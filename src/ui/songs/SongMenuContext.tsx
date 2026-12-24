import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { Alert } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { displayArtist, displayTitle } from '../../domain/services/songs';

type OpenMenu = (song: LibrarySong) => void;
const Context = createContext<OpenMenu | null>(null);

/**
 * Long press on a song row offers Play next and Add to queue (E04-REQ-60, 61).
 * More entries (playlists, favourites) join this menu in later epics.
 */
export function SongMenuProvider({
  store,
  children,
}: {
  store: NowPlayingStore;
  children: ReactNode;
}) {
  // Stable, so a song list does not re-render every row on each shell render.
  const open: OpenMenu = useCallback(
    song =>
      Alert.alert(displayTitle(song), displayArtist(song), [
        { text: 'Play next', onPress: () => store.playNext([song]) },
        { text: 'Add to queue', onPress: () => store.addToQueue([song]) },
        { text: 'Cancel', style: 'cancel' },
      ]),
    [store],
  );
  return <Context.Provider value={open}>{children}</Context.Provider>;
}

export const useSongMenu = () => useContext(Context);

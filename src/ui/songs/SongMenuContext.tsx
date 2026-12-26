import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';
import { displayArtist, displayTitle } from '../../domain/services/songs';
import { usePlaylistActions } from '../playlists/playlistActions';

type OpenMenu = (song: LibrarySong) => void;
const Context = createContext<OpenMenu | null>(null);

/**
 * Long press on a song row offers Play next and Add to queue (E04-REQ-60, 61).
 * Add to playlist joins it with the playlist provider (E05-REQ-08); the
 * Favourite entry comes with story 5.2.
 */
export function SongMenuProvider({
  store,
  children,
}: {
  store: NowPlayingStore;
  children: ReactNode;
}) {
  // Read through a ref so the callback stays stable and a song list does not
  // re-render every row when the library changes.
  const actions = usePlaylistActions();
  const playlists = useRef(actions);
  playlists.current = actions;
  const open: OpenMenu = useCallback(
    song =>
      Alert.alert(displayTitle(song), displayArtist(song), [
        { text: 'Play next', onPress: () => store.playNext([song]) },
        { text: 'Add to queue', onPress: () => store.addToQueue([song]) },
        ...(playlists.current && song.available
          ? [
              {
                text: 'Add to playlist',
                onPress: () => playlists.current?.addToPlaylist([song]),
              },
            ]
          : []),
        { text: 'Cancel', style: 'cancel' as const },
      ]),
    [store],
  );
  return <Context.Provider value={open}>{children}</Context.Provider>;
}

export const useSongMenu = () => useContext(Context);

import { createContext, useContext } from 'react';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistService } from '../../domain/services/PlaylistService';

/** Which screen layer shows the sheet: the app shell, or the Now Playing modal above it. */
export type Origin = 'shell' | 'player';

/**
 * Hooks for story 5.2: the Favourites row of the Add to playlist sheet. Absent
 * in this story, so the sheet lists New playlist and playlists only.
 */
export interface PlaylistExtensions {
  favourites?: {
    count: number;
    holds: (song: LibrarySong) => boolean;
    add: (songs: LibrarySong[]) => Promise<string>;
  };
}

export interface PlaylistActions {
  service: PlaylistService;
  library: LibrarySong[];
  extensions?: PlaylistExtensions;
  /** Add to playlist sheet for one song or many (E05-REQ-08, 13). */
  addToPlaylist: (songs: LibrarySong[], origin?: Origin) => void;
  newPlaylist: (songs?: LibrarySong[], origin?: Origin) => void;
  rename: (id: number, name: string) => void;
  pickSongs: (id: number, name: string) => void;
  notify: (text: string) => void;
  /** Now Playing reports whether its modal is open, so toasts reach the visible layer. */
  setPlayerVisible: (visible: boolean) => void;
}

export const PlaylistActionsContext = createContext<PlaylistActions | null>(
  null,
);

/** Null outside a provider (tests of other screens): entry points then stay hidden. */
export const usePlaylistActions = () => useContext(PlaylistActionsContext);

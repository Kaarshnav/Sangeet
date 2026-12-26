import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistService } from '../../domain/services/PlaylistService';
import { displayTitle } from '../../domain/services/songs';
import { PlaybackNotice } from '../../domain/services/playbackSignals';
import { PlaybackToast } from '../shell/PlaybackToast';
import {
  PlaylistActionsContext,
  type Origin,
  type PlaylistActions,
  type PlaylistExtensions,
} from './playlistActions';
import {
  AddToPlaylistSheet,
  AddSongsPicker,
  NameSheet,
} from './PlaylistSheets';

type Request =
  | { kind: 'add'; songs: LibrarySong[]; origin: Origin }
  | { kind: 'new'; songs: LibrarySong[]; origin: Origin }
  | { kind: 'rename'; id: number; name: string; origin: Origin }
  | { kind: 'picker'; id: number; name: string; origin: Origin };

export function PlaylistProvider({
  service,
  library,
  extensions,
  children,
}: {
  service: PlaylistService;
  library: LibrarySong[];
  extensions?: PlaylistExtensions;
  children: ReactNode;
}) {
  const [request, setRequest] = useState<Request | null>(null);
  const notice = useMemo(() => new PlaybackNotice(), []);
  // The toast shows on the layer the listener can see: the player while its
  // modal is open, the shell otherwise (E05-REQ-26).
  const [playerVisible, setPlayerVisible] = useState(false);
  const toastOrigin: Origin = playerVisible ? 'player' : 'shell';

  const open = useCallback((r: Request) => setRequest(r), []);
  useEffect(() => {
    // A sheet opened over Now Playing goes when it collapses.
    if (!playerVisible) {
      setRequest(r => (r && r.origin === 'player' ? null : r));
    }
  }, [playerVisible]);
  const notify = useCallback((text: string) => notice.show(text), [notice]);
  const actions = useMemo<PlaylistActions>(
    () => ({
      service,
      library,
      extensions,
      addToPlaylist: (songs, origin = 'shell') =>
        open({ kind: 'add', songs, origin }),
      newPlaylist: (songs = [], origin = 'shell') =>
        open({ kind: 'new', songs, origin }),
      rename: (id, name) => open({ kind: 'rename', id, name, origin: 'shell' }),
      pickSongs: (id, name) =>
        open({ kind: 'picker', id, name, origin: 'shell' }),
      notify,
      setPlayerVisible,
    }),
    [service, library, extensions, open, notify],
  );
  const value = useMemo(
    () => ({ actions, request, setRequest, notice, toastOrigin }),
    [actions, request, notice, toastOrigin],
  );
  return (
    <PlaylistActionsContext.Provider value={actions}>
      <Host.Provider value={value}>
        {children}
        <PlaylistOverlayHost origin="shell" />
      </Host.Provider>
    </PlaylistActionsContext.Provider>
  );
}

interface HostValue {
  actions: PlaylistActions;
  request: Request | null;
  setRequest: (r: Request | null) => void;
  notice: PlaybackNotice;
  toastOrigin: Origin;
}
const Host = createContext<HostValue | null>(null);

/**
 * Renders the open sheet and the toast for one layer. The shell mounts one; the
 * Now Playing modal mounts its own, so a sheet opened there shows above it.
 */
export function PlaylistOverlayHost({ origin }: { origin: Origin }) {
  const host = useContext(Host);
  if (!host) {
    return null;
  }
  const { actions, request, setRequest, notice, toastOrigin } = host;
  const close = () => setRequest(null);
  const mine = request && request.origin === origin ? request : null;
  return (
    <>
      {mine?.kind === 'add' ? (
        <AddToPlaylistSheet
          songs={mine.songs}
          onClose={close}
          onNew={() => {
            setRequest({ ...mine, kind: 'new' });
          }}
        />
      ) : mine?.kind === 'new' ? (
        <NameSheet
          testID="new-playlist-sheet"
          title="New playlist"
          subtitle={newSubtitle(mine.songs)}
          confirmLabel="Create"
          initial=""
          onCancel={close}
          onConfirm={async name => {
            const result = await actions.service.create(name, mine.songs);
            if (!result.ok) {
              return false;
            }
            close();
            actions.notify(result.message);
            return true;
          }}
        />
      ) : mine?.kind === 'rename' ? (
        <NameSheet
          testID="rename-playlist-sheet"
          title="Rename playlist"
          confirmLabel="Save"
          initial={mine.name}
          onCancel={close}
          onConfirm={async name => {
            const result = await actions.service.rename(mine.id, name);
            if (result.ok) {
              close();
            }
            return result.ok;
          }}
        />
      ) : mine?.kind === 'picker' ? (
        <AddSongsPicker
          playlistId={mine.id}
          playlistName={mine.name}
          onClose={close}
        />
      ) : null}
      {toastOrigin === origin ? <PlaybackToast notice={notice} /> : null}
    </>
  );
}

function newSubtitle(songs: LibrarySong[]): string | undefined {
  const ok = songs.filter(s => s.available);
  if (ok.length === 0) {
    return undefined;
  }
  return ok.length === 1
    ? `\u201C${displayTitle(ok[0])}\u201D will be added to it.`
    : `${ok.length} songs will be added to it.`;
}

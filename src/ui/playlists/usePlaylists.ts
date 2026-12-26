import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { LibrarySong } from '../../domain/ports/LibraryStore';
import type { PlaylistSummary } from '../../domain/ports/PlaylistStore';
import type {
  PlaylistDetail,
  PlaylistService,
} from '../../domain/services/PlaylistService';

/** The Playlists tab list; null until the first load. */
export function usePlaylistList(
  service: PlaylistService,
  library: LibrarySong[],
  /** A hidden pane does not reload; it catches up when it becomes active. */
  active = true,
) {
  const version = useSyncExternalStore(service.subscribe, service.getVersion);
  const [lists, setLists] = useState<PlaylistSummary[] | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    if (!active) {
      return;
    }
    const mine = ++latest.current;
    service.list().then(
      rows => {
        if (mine === latest.current) {
          setLists(rows);
        }
      },
      () => {},
    );
  }, [service, version, library, active]);
  return lists;
}

/**
 * One playlist's entries; `undefined` while loading, `null` once it is gone.
 * `override` lets the screen show a new order before the save finishes.
 */
export function usePlaylistDetail(
  service: PlaylistService,
  id: number,
  library: LibrarySong[],
  active = true,
) {
  const version = useSyncExternalStore(service.subscribe, service.getVersion);
  const [detail, setDetail] = useState<PlaylistDetail | null | undefined>(
    undefined,
  );
  const latest = useRef(0);
  const reload = useCallback(() => {
    const mine = ++latest.current;
    return service.detail(id).then(
      d => {
        if (mine === latest.current) {
          setDetail(d);
        }
      },
      () => {},
    );
  }, [service, id]);
  useEffect(() => {
    if (active) {
      reload();
    }
  }, [reload, version, library, active]);
  /** A local change (optimistic drag) makes any reload already in flight stale. */
  const invalidate = useCallback(() => {
    latest.current += 1;
  }, []);
  return { detail, setDetail, reload, invalidate };
}

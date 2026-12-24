import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { LibrarySong, LibraryStore } from '../domain/ports/LibraryStore';
import type { ScanService, ScanState } from '../domain/services/ScanService';

/**
 * Cached songs at once, then a scan on launch and on every return to the
 * foreground (REQ-01, REQ-03). Songs reload whenever the scan changes the library.
 */
export function useLibrary(store: LibraryStore, scanner: ScanService) {
  const [scan, setScan] = useState<ScanState>(scanner.getState());
  const [songs, setSongs] = useState<LibrarySong[]>([]);
  const [loaded, setLoaded] = useState(false);

  const latest = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const rows = await store.listSongs();
      if (mine === latest.current) {
        setSongs(rows); // The latest request wins, never an older one.
      }
    } catch {
      // Keep what is shown; the next change reloads it.
    }
    setLoaded(true);
  }, [store]);

  useEffect(() => {
    let live = true;
    const unsubscribe = scanner.subscribe(s => live && setScan(s));
    reload().then(() => {
      if (live) {
        scanner.requestScan();
      }
    });
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') {
        scanner.requestScan();
      }
    });
    return () => {
      live = false;
      unsubscribe();
      sub.remove();
    };
  }, [scanner, reload]);

  useEffect(() => {
    reload();
  }, [scan.libraryVersion, reload]);

  return { songs, scan, loaded };
}

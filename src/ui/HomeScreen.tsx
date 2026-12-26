import type { LibrarySong } from '../domain/ports/LibraryStore';
import type { ScanState } from '../domain/services/ScanService';
import { selectHomeScreen } from '../domain/services/homeScreen';
import { EmptyState, ScanErrorScreen, ScanningScreen } from './EmptyState';
import { useMemo } from 'react';
import type { PlaybackNotice } from '../domain/services/playbackSignals';
import type { PlaylistService } from '../domain/services/PlaylistService';
import { NowPlayingStore } from '../domain/services/NowPlayingStore';
import { AppShell } from './shell/AppShell';

interface Props {
  songs: LibrarySong[];
  scan: ScanState;
  onOpenFiles: () => Promise<boolean>;
  onRetry?: () => void;
  /** Defaults to a fresh in-memory store (tests of the first-run screens). */
  nowPlaying?: NowPlayingStore;
  notice?: PlaybackNotice;
  playlists?: PlaylistService;
}

/** First-run router: scanning, empty, unsupported or the library (REQ-19 to 26). */
export function HomeScreen({
  songs,
  scan,
  onOpenFiles,
  onRetry,
  nowPlaying: provided,
  notice,
  playlists,
}: Props) {
  const nowPlaying = useMemo(
    () => provided ?? new NowPlayingStore(),
    [provided],
  );
  const screen = selectHomeScreen(songs.length, scan);
  switch (screen) {
    case 'scanning':
      return (
        <ScanningScreen progress={scan.showProgress ? scan.progress : null} />
      );
    case 'error':
      return <ScanErrorScreen onRetry={onRetry ?? (() => {})} />;
    case 'empty':
    case 'unsupported':
      return <EmptyState variant={screen} onOpenFiles={onOpenFiles} />;
    default:
      return (
        <AppShell
          songs={songs}
          scan={scan}
          nowPlaying={nowPlaying}
          notice={notice}
          playlists={playlists}
          onRescan={() => onRetry?.()}
          onOpenFiles={() => {
            onOpenFiles();
          }}
        />
      );
  }
}

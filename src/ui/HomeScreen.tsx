import type { LibrarySong } from '../domain/ports/LibraryStore';
import type { ScanState } from '../domain/services/ScanService';
import { selectHomeScreen } from '../domain/services/homeScreen';
import { EmptyState, ScanErrorScreen, ScanningScreen } from './EmptyState';
import { LibraryList } from './LibraryList';

interface Props {
  songs: LibrarySong[];
  scan: ScanState;
  onOpenFiles: () => Promise<boolean>;
  onRetry?: () => void;
}

/** First-run router: scanning, empty, unsupported or the library (REQ-19 to 26). */
export function HomeScreen({ songs, scan, onOpenFiles, onRetry }: Props) {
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
        <LibraryList
          songs={songs}
          progress={
            scan.phase === 'scanning' && scan.showProgress
              ? scan.progress
              : null
          }
        />
      );
  }
}

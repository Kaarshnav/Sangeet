import type { ScanState } from './ScanService';

export type HomeScreen =
  | 'library'
  | 'scanning'
  | 'error'
  | 'empty'
  | 'unsupported';

/**
 * Which first-run screen to show (REQ-19, 21, 22, 25, 26). The empty state
 * never shows before a scan has finished, and never while one runs.
 */
export function selectHomeScreen(
  songCount: number,
  scan: ScanState,
): HomeScreen {
  if (songCount > 0) {
    return 'library';
  }
  if (scan.phase === 'scanning') {
    return 'scanning';
  }
  if (scan.error) {
    return 'error'; // A failed scan never shows the empty state.
  }
  if (!scan.hasCompleted) {
    return 'scanning';
  }
  return scan.unsupportedFormats.length > 0 ? 'unsupported' : 'empty';
}

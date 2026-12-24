/**
 * Slots of the shell. Later stories fill them: Home (3.4), Albums/Artists (3.2),
 * Folders and Search (3.3), Playlists (epic 5). Add a row here and a pane in AppShell.
 */
export type TabKey = 'home' | 'library' | 'playlists' | 'search';
export type SegmentKey = 'songs' | 'albums' | 'artists' | 'folders';

export const TABS: { key: TabKey; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'library', label: 'Library' },
  { key: 'playlists', label: 'Playlists' },
  { key: 'search', label: 'Search' },
];

export const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: 'songs', label: 'Songs' },
  { key: 'albums', label: 'Albums' },
  { key: 'artists', label: 'Artists' },
  { key: 'folders', label: 'Folders' },
];

/** Library until Home has content (story 3.4); then change this to 'home'. */
export const INITIAL_TAB: TabKey = 'library';

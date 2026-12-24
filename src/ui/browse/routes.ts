/** A page opened from Albums or Artists; the shell keeps a stack of them (E03-REQ-33). */
export type BrowseRoute = (
  | { kind: 'album'; key: string }
  | { kind: 'artist'; key: string }
) & {
  /** Set when the page was opened from the Search tab; Back returns there. */
  from?: 'search';
};

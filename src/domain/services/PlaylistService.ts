import { PlaylistGone } from '../errors';
import type { LibrarySong } from '../ports/LibraryStore';
import type {
  PlaylistEntry,
  PlaylistStore,
  PlaylistSummary,
} from '../ports/PlaylistStore';
import {
  addedMessage,
  bulkMessage,
  cleanPlaylistName,
  createdMessage,
  MESSAGE_ALREADY,
  MESSAGE_GONE,
  pickedMessage,
  sortPlaylists,
} from './playlists';

export interface PlaylistDetail {
  id: number;
  name: string;
  entries: PlaylistEntry[];
  availableCount: number;
  unavailableCount: number;
  /** Duration of available songs only (INV-4). */
  totalMs: number;
}

export type NameOutcome = { ok: true; name: string } | { ok: false };

export type CreateOutcome =
  | { ok: false }
  | { ok: true; id: number; name: string; message: string };

export interface AddOutcome {
  added: number;
  already: number;
  /** The toast text. */
  message: string;
}

/**
 * Playlist rules over the store: name rules, add outcomes and their toast text,
 * and a change signal so open screens reload. Unavailable songs are never added
 * (E05-REQ-12); entries already there stay as they are (E05-REQ-10).
 */
export class PlaylistService {
  private changes = 0;
  private listeners = new Set<() => void>();

  constructor(
    private readonly store: PlaylistStore,
    private readonly locale?: string,
  ) {}

  /** Bumps on every change; screens reload when it moves. */
  getVersion = () => this.changes;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private touch() {
    this.changes += 1;
    this.listeners.forEach(l => l());
  }

  /** A to Z by name (E05-REQ-01). */
  async list(): Promise<PlaylistSummary[]> {
    return sortPlaylists(await this.store.listPlaylists(), this.locale);
  }

  async detail(id: number): Promise<PlaylistDetail | null> {
    const record = await this.store.getPlaylist(id);
    if (!record) {
      return null;
    }
    const entries = await this.store.listEntries(id);
    const ok = entries.filter(e => e.available);
    return {
      ...record,
      entries,
      availableCount: ok.length,
      unavailableCount: entries.length - ok.length,
      totalMs: ok.reduce((sum, e) => sum + e.durationMs, 0),
    };
  }

  /** Playlist ids that hold the song, for the "✓ Added" marker (E05-REQ-11). */
  holding(trackId: string) {
    return this.store.playlistsHolding(trackId);
  }

  /** Creates a playlist, with the given songs when opened from a song (E05-REQ-06, 07). */
  async create(
    rawName: string,
    songs: LibrarySong[] = [],
  ): Promise<CreateOutcome> {
    const check = cleanPlaylistName(rawName);
    if (!check.ok) {
      return check;
    }
    const ids = offered(songs).map(s => s.trackId);
    const id = await this.store.createPlaylist(check.name, ids);
    this.touch();
    return {
      ok: true,
      name: check.name,
      id,
      message: createdMessage(check.name, new Set(ids).size),
    };
  }

  async rename(id: number, rawName: string): Promise<NameOutcome> {
    const check = cleanPlaylistName(rawName);
    if (check.ok) {
      await this.store.renamePlaylist(id, check.name);
      this.touch();
    }
    return check;
  }

  async delete(id: number): Promise<void> {
    await this.store.deletePlaylist(id);
    this.touch();
  }

  /** Taps a playlist in the Add to playlist sheet (E05-REQ-09, 10, 13). */
  async addToPlaylist(
    id: number,
    songs: LibrarySong[],
    kind: 'sheet' | 'picker' = 'sheet',
  ): Promise<AddOutcome> {
    const wanted = offered(songs);
    if (wanted.length === 0) {
      return { added: 0, already: 0, message: MESSAGE_ALREADY };
    }
    // The store checks the playlist and adds in one transaction, so a playlist
    // deleted meanwhile gets a clear message, not a stray row.
    let added: number;
    try {
      added = await this.store.addTracks(
        id,
        wanted.map(s => s.trackId),
      );
    } catch (error) {
      if (error instanceof PlaylistGone) {
        this.touch();
        return { added: 0, already: 0, message: MESSAGE_GONE };
      }
      throw error;
    }
    const record = await this.store.getPlaylist(id);
    if (!record) {
      return { added, already: 0, message: MESSAGE_GONE };
    }
    const already = wanted.length - added;
    if (added > 0) {
      this.touch();
    }
    const message =
      added === 0
        ? MESSAGE_ALREADY
        : kind === 'picker'
        ? pickedMessage(added, record.name)
        : wanted.length === 1
        ? addedMessage(record.name)
        : bulkMessage(added, already, record.name);
    return { added, already, message };
  }

  async removeSong(id: number, trackId: string): Promise<void> {
    await this.store.removeTrack(id, trackId);
    this.touch();
  }

  /** Saved at once (E05-REQ-26); the playing queue is not touched (E05-REQ-27). */
  async move(id: number, from: number, to: number): Promise<void> {
    await this.store.moveEntry(id, from, to);
    this.touch();
  }
}

/** Available songs once each (E05-REQ-12). */
function offered(songs: LibrarySong[]): LibrarySong[] {
  const seen = new Set<string>();
  return songs.filter(s => {
    if (!s.available || seen.has(s.trackId)) {
      return false;
    }
    seen.add(s.trackId);
    return true;
  });
}

import type { LibrarySong } from '../src/domain/ports/LibraryStore';
import { NowPlayingStore } from '../src/domain/services/NowPlayingStore';
import {
  PlaybackService,
  SPEED_SETTING_KEY,
  parseSpeed,
} from '../src/domain/services/PlaybackService';
import {
  SPEED_CHOICES,
  formatClock,
  formatRemaining,
  formatSpeed,
  spokenPosition,
} from '../src/domain/services/playerFormat';
import { FakeFileSystem } from '../test-utils/fakes';
import { FakePlayerEngine } from '../test-utils/FakePlayerEngine';

const song = (i: number): LibrarySong => ({
  trackId: `Music/s${i}.mp3`,
  title: `Song ${i}`,
  artist: 'Artist',
  album: 'Album',
  durationMs: 200000,
  artPath: null,
  available: true,
});

function setup(
  count = 6,
  opts: {
    random?: () => number;
    saved?: string | null;
    saveFails?: boolean;
    /** Holds the saved speed back until released. */
    gate?: Promise<void>;
  } = {},
) {
  const files = new FakeFileSystem();
  const songs = Array.from({ length: count }, (_, i) => song(i));
  songs.forEach(s => files.addFile(s.trackId));
  const engine = new FakePlayerEngine();
  const store = new NowPlayingStore();
  const clock = { t: 1_000_000 };
  const saved = new Map<string, string>();
  if (opts.saved !== undefined && opts.saved !== null) {
    saved.set(SPEED_SETTING_KEY, opts.saved);
  }
  const service = new PlaybackService({
    engine,
    store,
    files,
    documentsDir: async () => '/docs',
    random: opts.random,
    now: () => clock.t,
    settings: {
      getSetting: async k => {
        await opts.gate;
        return saved.get(k) ?? null;
      },
      setSetting: async (k, v) => {
        if (opts.saveFails) {
          throw new Error('disk full');
        }
        saved.set(k, v);
      },
    },
  });
  const settle = async () => {
    for (let i = 0; i < 8; i++) {
      await service.idle();
    }
  };
  /** A progress tick well after any earlier seek. */
  const progress = (positionMs: number) => {
    clock.t += 1000;
    engine.emit({ type: 'progress', positionMs, durationMs: 200000 });
  };
  /** A tick right after a seek, e.g. one that was already on its way. */
  const staleProgress = (positionMs: number) =>
    engine.emit({ type: 'progress', positionMs, durationMs: 200000 });
  const start = async (at = 0) => {
    store.playFrom(songs, songs[at].trackId);
    await settle();
  };
  const ids = () => store.getState().queue;
  return {
    files,
    songs,
    engine,
    store,
    service,
    saved,
    clock,
    staleProgress,
    settle,
    progress,
    start,
    ids,
  };
}

type T = ReturnType<typeof setup>;
const seeks = (t: T) => t.engine.calls.filter(c => c.startsWith('seek:'));
const original = (t: T) => t.songs.map(s => s.trackId);
/** A deterministic sequence so shuffles are repeatable but not the identity. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('30 second jump (E04-REQ-31 to 38)', () => {
  it('jumps forward one 30 s of song time and keeps the song, at any speed (E04-REQ-31, 34, 36)', async () => {
    const t = setup();
    await t.start(1);
    t.store.setRate(1.5);
    await t.settle();
    t.progress(60000);
    t.store.jumpForward();
    await t.settle();
    expect(seeks(t)).toEqual(['seek:90000']);
    expect(t.store.getState().currentId).toBe('Music/s1.mp3');
    expect(t.engine.skips).toEqual([]);
    expect(t.store.getProgress().positionMs).toBe(90000);
    expect(t.store.getState().playing).toBe(true);
  });

  it('jumps back 30 s and stops at 0:00 (E04-REQ-32)', async () => {
    const t = setup();
    await t.start(1);
    t.progress(40000);
    t.store.jumpBack();
    await t.settle();
    t.progress(10000);
    t.store.jumpBack();
    await t.settle();
    expect(seeks(t)).toEqual(['seek:10000', 'seek:0']);
    expect(t.store.getState().currentId).toBe('Music/s1.mp3');
  });

  it('goes to the next song when a forward jump passes the end (E04-REQ-33)', async () => {
    const t = setup();
    await t.start(1);
    t.progress(180000);
    t.store.jumpForward();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
    expect(t.store.getState().playing).toBe(true);
    expect(t.engine.skips).toEqual([2]);
  });

  it('on the last song with repeat off stays there, paused at 0:00; with repeat all wraps', async () => {
    const t = setup(3);
    await t.start(2);
    t.progress(190000);
    t.store.jumpForward();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
    expect(t.store.getState().playing).toBe(false);
    expect(t.store.getProgress().positionMs).toBe(0);
    t.store.togglePlaying();
    await t.settle();
    t.store.setRepeat('all');
    t.progress(190000);
    t.store.jumpForward();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s0.mp3');
    expect(t.store.getState().playing).toBe(true);
  });

  it('moves the position while paused and stays paused (E04-REQ-35)', async () => {
    const t = setup();
    await t.start(0);
    t.progress(20000);
    t.store.togglePlaying();
    await t.settle();
    t.engine.calls.length = 0;
    t.store.jumpForward();
    await t.settle();
    expect(t.engine.calls).toEqual(['seek:50000']);
    expect(t.store.getState().playing).toBe(false);
    // Past the end while paused: the next song loads but nothing plays.
    t.progress(190000);
    t.store.jumpForward();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s1.mp3');
    expect(t.store.getState().playing).toBe(false);
    expect(t.engine.calls).not.toContain('play');
  });

  it('does nothing with no song', async () => {
    const t = setup();
    t.store.jumpForward();
    t.store.jumpBack();
    await t.settle();
    expect(t.engine.calls).toEqual([]);
  });
});

describe('shuffle (E04-REQ-39, 40)', () => {
  it('keeps the current song first and the rest random without repeats, without reloading', async () => {
    const t = setup(6, { random: seq(0.1, 0.9, 0.4, 0.6, 0.2) });
    await t.start(2);
    t.engine.calls.length = 0;
    t.store.toggleShuffle();
    await t.settle();
    const order = t.ids();
    expect(order[0]).toBe('Music/s2.mp3');
    expect([...order].sort()).toEqual([...original(t)].sort());
    expect(order).not.toEqual(original(t));
    expect(new Set(order).size).toBe(6);
    expect(t.store.getModes().shuffle).toBe(true);
    expect(t.engine.calls).toEqual(['reorder']);
    expect(t.engine.tracks.map(x => x.id)).toEqual(order);
    expect(t.engine.index).toBe(0);
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
    expect(t.store.getState().playing).toBe(true);
  });

  it('restores the original order, from the current song, when turned off', async () => {
    const t = setup(6, { random: seq(0.1, 0.9, 0.4, 0.6, 0.2) });
    await t.start(2);
    t.store.toggleShuffle();
    await t.settle();
    t.store.next();
    await t.settle();
    const now = t.store.getState().currentId!;
    t.store.toggleShuffle();
    await t.settle();
    expect(t.ids()).toEqual(original(t));
    expect(t.store.getState().currentId).toBe(now);
    expect(t.engine.index).toBe(original(t).indexOf(now));
    expect(t.store.getModes().shuffle).toBe(false);
    // Next after unshuffle follows the original order (repeat all wraps the last song).
    t.store.setRepeat('all');
    t.store.next();
    await t.settle();
    expect(t.store.getState().currentId).toBe(
      original(t)[(original(t).indexOf(now) + 1) % 6],
    );
  });

  it('reloads at the same position when the engine cannot reorder', async () => {
    const t = setup(4, { random: seq(0.3, 0.7) });
    await t.start(1);
    t.progress(45000);
    t.engine.reorder = async () => {
      throw new Error('active song changed');
    };
    t.store.toggleShuffle();
    await t.settle();
    expect(t.engine.calls.filter(c => c === 'load')).toHaveLength(2);
    expect(t.engine.positionMs).toBe(45000);
    expect(t.engine.tracks[0].id).toBe('Music/s1.mp3');
  });

  it('applies a shuffle that is on to the next list the listener plays', async () => {
    const t = setup(5, { random: seq(0.2, 0.8, 0.5) });
    await t.start(0);
    t.store.toggleShuffle();
    await t.settle();
    t.store.playFrom(t.songs, 'Music/s3.mp3');
    await t.settle();
    expect(t.ids()[0]).toBe('Music/s3.mp3');
    expect([...t.ids()].sort()).toEqual([...original(t)].sort());
    expect(t.engine.tracks.map(x => x.id)).toEqual(t.ids());
  });

  it('keeps the flag with no song and shuffles when one starts; turning off after a rescan prune keeps the survivors in original order', async () => {
    const t = setup(5, { random: seq(0.2, 0.8, 0.5) });
    t.store.toggleShuffle();
    await t.settle();
    expect(t.store.getModes().shuffle).toBe(true);
    expect(t.engine.calls).toEqual([]);
    await t.start(1);
    expect(t.ids()[0]).toBe('Music/s1.mp3');
    t.store.prune(t.songs.filter(s => s.trackId !== 'Music/s4.mp3'));
    await t.settle();
    expect(t.ids()).toHaveLength(4);
    t.store.toggleShuffle();
    await t.settle();
    expect(t.ids()).toEqual(original(t).slice(0, 4));
  });
});

describe('repeat (E04-REQ-42, 43, 44)', () => {
  it('cycles off, all, one, off and tells the engine', async () => {
    const t = setup();
    await t.start(0);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      t.store.cycleRepeat();
      await t.settle();
      seen.push(`${t.store.getModes().repeat}/${t.engine.repeat}`);
    }
    expect(seen).toEqual(['all/all', 'one/one', 'off/off', 'all/all']);
  });

  it('Next under repeat one goes to the next song (E04-REQ-43)', async () => {
    const t = setup();
    await t.start(0);
    t.store.setRepeat('one');
    await t.settle();
    t.store.next();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s1.mp3');
  });

  it('reshuffles a shuffled repeat-all cycle on Next and does not start with the song just played', async () => {
    // A constant 0 would keep rotating the same song to the front; the guard must swap it.
    for (const random of [() => 0, () => 0.999, seq(0.5, 0.1, 0.9)]) {
      const t = setup(4, { random });
      await t.start(0);
      t.store.setRepeat('all');
      t.store.toggleShuffle();
      await t.settle();
      for (let i = 0; i < 3; i++) {
        t.store.next();
        await t.settle();
      }
      const last = t.store.getState().currentId!;
      expect(last).toBe(t.ids()[3]);
      t.store.next();
      await t.settle();
      const order = t.ids();
      expect(order[0]).not.toBe(last);
      expect(t.store.getState().currentId).toBe(order[0]);
      expect([...order].sort()).toEqual([...original(t)].sort());
      expect(t.engine.tracks.map(x => x.id)).toEqual(order);
      expect(t.engine.index).toBe(0);
      expect(t.store.getState().playing).toBe(true);
    }
  });

  it('fully reshuffles when the engine itself wraps, and never starts with the song just played', async () => {
    const firsts = new Set<string>();
    for (let k = 0; k < 12; k++) {
      const rnd = seq(
        0.13 * (k + 1) - Math.floor(0.13 * (k + 1)),
        0.71,
        0.37,
        0.93,
      );
      const t = setup(4, { random: rnd });
      await t.start(0);
      t.store.setRepeat('all');
      t.store.toggleShuffle();
      await t.settle();
      const first = t.ids();
      for (let i = 0; i < 3; i++) {
        t.clock.t += 1000;
        t.engine.finishTrack();
        await t.settle();
      }
      const lastPlayed = t.store.getState().currentId;
      expect(lastPlayed).toBe(first[3]);
      t.clock.t += 1000;
      t.engine.finishTrack(); // wraps natively to index 0
      await t.settle();
      const second = t.ids();
      firsts.add(second[0]);
      expect(second[0]).not.toBe(lastPlayed);
      expect(t.store.getState().currentId).toBe(second[0]);
      expect(t.engine.tracks[t.engine.index].id).toBe(second[0]);
      expect([...second].sort()).toEqual([...first].sort());
      expect(t.engine.tracks.map(x => x.id)).toEqual(second);
    }
    // Not always the first song of the previous cycle.
    expect(firsts.size).toBeGreaterThan(1);
  });

  it('never lands a new cycle on a missing file (INV-4)', async () => {
    const t = setup(4, { random: seq(0.3, 0.8, 0.1) });
    await t.start(0);
    t.store.setRepeat('all');
    t.store.toggleShuffle();
    await t.settle();
    for (let i = 0; i < 3; i++) {
      t.store.next();
      await t.settle();
    }
    // Every file but the last-played one and one other is gone.
    const last = t.store.getState().currentId!;
    const keep = t.ids()[1];
    t.songs.forEach(x => {
      if (x.trackId !== last && x.trackId !== keep) {
        t.files.nodes.delete(x.trackId);
      }
    });
    t.store.next();
    await t.settle();
    expect([last, keep]).toContain(t.store.getState().currentId);
    expect(t.engine.tracks[t.engine.index].id).toBe(
      t.store.getState().currentId,
    );
  });

  it('a one-song repeat-all queue just repeats it', async () => {
    const t = setup(1);
    await t.start(0);
    t.store.setRepeat('all');
    t.store.toggleShuffle();
    await t.settle();
    t.store.next();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s0.mp3');
    expect(t.store.getState().playing).toBe(true);
  });
});

describe('speed (E04-REQ-45, 46, 47)', () => {
  it('offers the six speeds', () => {
    expect([...SPEED_CHOICES]).toEqual([0.5, 0.75, 1, 1.25, 1.5, 2]);
    expect(SPEED_CHOICES.map(formatSpeed)).toEqual([
      '0.5',
      '0.75',
      '1',
      '1.25',
      '1.5',
      '2',
    ]);
  });

  it('applies the chosen speed, keeps it for the next song and saves it', async () => {
    const t = setup();
    await t.start(0);
    t.store.setRate(1.25);
    await t.settle();
    expect(t.engine.rate).toBe(1.25);
    expect(t.store.getModes().rate).toBe(1.25);
    expect(t.saved.get(SPEED_SETTING_KEY)).toBe('1.25');
    t.store.next();
    await t.settle();
    t.store.playFrom(t.songs, 'Music/s4.mp3'); // a new list reloads the engine
    await t.settle();
    expect(t.engine.rate).toBe(1.25);
    expect(t.engine.calls).toContain('rate:1.25');
    expect(t.engine.calls[t.engine.calls.length - 1]).toBe('rate:1.25');
  });

  it('clamps out-of-range values to 0.5 and 2.0', async () => {
    const t = setup();
    await t.start(0);
    t.store.setRate(3);
    await t.settle();
    expect(t.engine.rate).toBe(2);
    t.store.setRate(0.1);
    await t.settle();
    expect(t.engine.rate).toBe(0.5);
    expect(t.store.getModes().rate).toBe(0.5);
  });

  it('clamps a saved speed, ignores nonsense, and never starts playback (INV-3)', async () => {
    expect(parseSpeed('3.0')).toBe(2);
    expect(parseSpeed('0.1')).toBe(0.5);
    expect(parseSpeed('1.25')).toBe(1.25);
    expect(parseSpeed('fast')).toBe(1);
    expect(parseSpeed(null)).toBe(1);
    for (const bad of ['', '   ', '0', '-1', 'Infinity', '-Infinity', 'NaN']) {
      expect(parseSpeed(bad)).toBe(1);
    }
    const t = setup(3, { saved: '3.0' });
    await t.settle();
    await Promise.resolve();
    await t.settle();
    // Shown at once, but the engine hears it only when playback starts (INV-3).
    expect(t.store.getModes().rate).toBe(2);
    expect(t.engine.calls).toEqual([]);
    expect(t.store.getState().playing).toBe(false);
    await t.start(0);
    expect(t.engine.rate).toBe(2);
    expect(t.engine.calls).toContain('rate:2');
  });

  it('keeps the speed in memory when saving fails', async () => {
    const t = setup(3, { saveFails: true });
    await t.start(0);
    t.store.setRate(1.5);
    await t.settle();
    expect(t.engine.rate).toBe(1.5);
  });
});

describe('seek and the store without a service', () => {
  it('seeks the engine and moves progress at once', async () => {
    const t = setup();
    await t.start(0);
    t.store.seekTo(61234.4);
    await t.settle();
    expect(seeks(t)).toEqual(['seek:61234']);
    expect(t.store.getProgress().positionMs).toBe(61234);
  });

  it('changes only its own modes and progress when no service is attached', () => {
    const store = new NowPlayingStore();
    store.playFrom([song(0)], 'Music/s0.mp3');
    store.seekTo(5000);
    store.toggleShuffle();
    store.cycleRepeat();
    store.setRate(9);
    store.jumpForward();
    expect(store.getProgress().positionMs).toBe(5000);
    expect(store.getModes()).toEqual({
      shuffle: true,
      repeat: 'all',
      rate: 2,
    });
  });
});

describe('time text (E04-REQ-29, 30, 53)', () => {
  it('shows elapsed and remaining, h:mm:ss over an hour', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(72000)).toBe('1:12');
    expect(formatClock(3599000)).toBe('59:59');
    expect(formatClock(7200000)).toBe('2:00:00');
    expect(formatClock(3723000)).toBe('1:02:03');
    expect(formatRemaining(72000, 205000)).toBe('-2:13');
    expect(formatRemaining(60000, 7200000)).toBe('-1:59:00');
    expect(formatRemaining(1000, 0)).toBe('--:--');
    expect(formatRemaining(300000, 200000)).toBe('-0:00');
  });

  it('reads position of duration for VoiceOver', () => {
    expect(spokenPosition(72000, 205000)).toBe('1 minute 12 of 3 minutes 25');
    expect(spokenPosition(5000, 180000)).toBe('5 seconds of 3 minutes');
    expect(spokenPosition(3723000, 7200000)).toBe(
      '1 hour 2 minutes 3 of 2 hours',
    );
    expect(spokenPosition(0, 0)).toBe('0 seconds');
  });
});

describe('ordering, events and seeks (review fixes)', () => {
  it('tapping the playing song of the original list keeps audio and the shuffled order', async () => {
    const t = setup(6, { random: seq(0.1, 0.9, 0.4, 0.6, 0.2) });
    await t.start(2);
    t.store.toggleShuffle();
    await t.settle();
    const order = t.ids();
    t.engine.calls.length = 0;
    t.store.playFrom(t.songs, 'Music/s2.mp3');
    await t.settle();
    expect(t.engine.calls).toEqual([]);
    expect(t.ids()).toEqual(order);
    expect(t.engine.playing).toBe(true);
    // A different list still replaces the queue.
    t.store.playFrom(t.songs.slice(1), 'Music/s2.mp3');
    await t.settle();
    expect(t.engine.calls).toContain('load');
  });

  it('Next right after a shuffle toggle plays the song the screens show', async () => {
    const t = setup(6, { random: seq(0.1, 0.9, 0.4, 0.6, 0.2) });
    await t.start(2);
    t.store.toggleShuffle();
    t.store.next(); // no settle in between
    const shown = t.store.getState().currentId!;
    expect(shown).toBe(t.ids()[1]);
    await t.settle();
    expect(t.store.getState().currentId).toBe(shown);
    expect(t.engine.tracks[t.engine.index].id).toBe(shown);
    expect(t.engine.playing).toBe(true);
    // And the same when shuffle goes off again.
    t.store.toggleShuffle();
    t.store.next();
    const after = t.store.getState().currentId!;
    await t.settle();
    expect(t.engine.tracks[t.engine.index].id).toBe(after);
    expect(t.store.getState().currentId).toBe(after);
  });

  it('ignores the engine own steps while it reorders', async () => {
    const t = setup(5, { random: seq(0.1, 0.9, 0.4, 0.6, 0.2) });
    await t.start(2);
    t.engine.reorder = async (tracks, currentId) => {
      t.engine.tracks = tracks;
      t.engine.index = tracks.findIndex(x => x.id === currentId);
      // Removing and adding around the active song reports odd steps.
      t.engine.emit({ type: 'track-changed', index: 0, trackId: null });
      t.engine.emit({ type: 'track-changed', index: 3, trackId: null });
      t.engine.emit({
        type: 'track-changed',
        index: 1,
        trackId: 'Music/s4.mp3',
      });
    };
    t.store.toggleShuffle();
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
    // Late echoes just after it are ignored too, then real events count again.
    t.engine.emit({ type: 'track-changed', index: 2, trackId: null });
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
  });

  it('re-applies the speed after the reload fallback', async () => {
    const t = setup(4, { random: seq(0.3, 0.7) });
    await t.start(1);
    t.store.setRate(1.5);
    await t.settle();
    t.engine.reorder = async () => {
      throw new Error('active song changed');
    };
    t.engine.calls.length = 0;
    t.store.toggleShuffle();
    await t.settle();
    expect(t.engine.calls).toEqual(['load', 'rate:1.5']);
  });

  it('ignores progress from before a seek and bases quick jumps on the new position', async () => {
    const t = setup();
    await t.start(0);
    t.progress(60000);
    t.store.jumpForward();
    t.store.jumpForward(); // before the first one finished
    t.staleProgress(60000);
    await t.settle();
    t.staleProgress(60000); // still within the settle window
    expect(seeks(t)).toEqual(['seek:90000', 'seek:120000']);
    expect(t.store.getProgress().positionMs).toBe(120000);
    t.progress(121000); // later ticks count again
    expect(t.store.getProgress().positionMs).toBe(121000);
  });

  it('does not seek to the very end', async () => {
    const t = setup();
    await t.start(0);
    t.progress(1000);
    t.store.seekTo(200000);
    await t.settle();
    t.store.seekTo(999999);
    await t.settle();
    expect(seeks(t)).toEqual(['seek:199000', 'seek:199000']);
  });

  it('reports a jump as moved only when the position changed within the song', async () => {
    const t = setup(3);
    await t.start(1);
    expect(t.store.jumpBack()).toBe(false); // at 0:00
    t.progress(20000);
    expect(t.store.jumpBack()).toBe(true);
    await t.settle();
    t.progress(50000);
    expect(t.store.jumpForward()).toBe(true);
    await t.settle();
    t.progress(190000);
    expect(t.store.jumpForward()).toBe(false); // changed song
    await t.settle();
    expect(t.store.getState().currentId).toBe('Music/s2.mp3');
  });

  it('does not let a late saved speed replace one the listener chose', async () => {
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    const t = setup(3, { saved: '1.5', gate });
    t.store.setRate(1.25);
    release();
    await t.settle();
    await Promise.resolve();
    await t.settle();
    expect(t.engine.rate).toBe(1.25);
    expect(t.store.getModes().rate).toBe(1.25);
  });
});

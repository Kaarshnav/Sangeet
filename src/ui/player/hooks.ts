import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import type {
  NowPlayingStore,
  PlaybackModes,
  PlaybackProgress,
} from '../../domain/services/NowPlayingStore';

const none = () => () => {};
const zero: PlaybackProgress = { positionMs: 0, durationMs: 0 };

/** Position and length of the current song; ticks about once a second. */
export function useProgress(store: NowPlayingStore | undefined) {
  return useSyncExternalStore(
    store ? store.subscribeProgress : none,
    store ? store.getProgress : () => zero,
  );
}

export function useModes(store: NowPlayingStore): PlaybackModes {
  return useSyncExternalStore(store.subscribeModes, store.getModes);
}

/** A short "+30s" or "-30s" cue that clears itself (E04-REQ-31, 32). */
export function useJumpCue() {
  const [cue, setCue] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );
  const show = (text: string) => {
    setCue(text);
    AccessibilityInfo.announceForAccessibility?.(text);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setCue(null), 900);
  };
  return { cue, show };
}

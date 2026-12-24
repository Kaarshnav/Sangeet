import { useSyncExternalStore } from 'react';
import type { NowPlayingStore } from '../../domain/services/NowPlayingStore';

export function useNowPlaying(store: NowPlayingStore) {
  return useSyncExternalStore(store.subscribe, store.getState);
}

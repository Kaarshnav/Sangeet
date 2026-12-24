import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { UnplayableRegistry } from '../../domain/services/playbackSignals';

const EMPTY: ReadonlySet<string> = new Set();
const Context = createContext<ReadonlySet<string>>(EMPTY);

/** Gives every song list the set of songs that failed to play (E04-REQ-22). */
export function UnplayableProvider({
  registry,
  children,
}: {
  registry?: UnplayableRegistry;
  children: ReactNode;
}) {
  const ids = useSyncExternalStore(
    registry?.subscribe ?? noSubscribe,
    registry?.getSnapshot ?? (() => EMPTY),
  );
  return <Context.Provider value={ids}>{children}</Context.Provider>;
}

const noSubscribe = () => () => {};

export const useUnplayable = () => useContext(Context);

import ReactTestRenderer from 'react-test-renderer';
import type {
  LibrarySong,
  LibraryStore,
} from '../src/domain/ports/LibraryStore';
import type {
  ScanService,
  ScanState,
} from '../src/domain/services/ScanService';
import { useLibrary } from '../src/ui/useLibrary';

const song = (t: string): LibrarySong => ({
  trackId: `${t}.mp3`,
  title: t,
  artist: 'a',
  album: 'b',
  durationMs: 1,
  artPath: null,
  available: true,
});

it('lets the latest reload win when an older one resolves later', async () => {
  const resolvers: ((s: LibrarySong[]) => void)[] = [];
  const store = {
    listSongs: () => new Promise<LibrarySong[]>(r => resolvers.push(r)),
  } as unknown as LibraryStore;
  let listener!: (s: ScanState) => void;
  const state = { libraryVersion: 0 } as ScanState;
  const scanner = {
    getState: () => state,
    subscribe: (l: (s: ScanState) => void) => {
      listener = l;
      return () => {};
    },
    requestScan: jest.fn().mockResolvedValue(null),
  } as unknown as ScanService;
  let result!: ReturnType<typeof useLibrary>;
  const Probe = () => {
    result = useLibrary(store, scanner);
    return null;
  };
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(<Probe />);
  });
  await ReactTestRenderer.act(async () => {
    listener({ ...state, libraryVersion: 1 });
  });
  const last = resolvers.length - 1;
  expect(last).toBeGreaterThan(0);
  await ReactTestRenderer.act(async () => {
    resolvers[last]([song('new')]);
  });
  await ReactTestRenderer.act(async () => {
    resolvers[0]([song('old')]);
  });
  expect(result.songs.map(s => s.title)).toEqual(['new']);
});

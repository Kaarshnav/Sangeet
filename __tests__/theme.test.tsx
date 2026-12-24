import ReactTestRenderer from 'react-test-renderer';
import { SqliteRepositories } from '../src/adapters/db/SqliteRepositories';
import { ThemeProvider } from '../src/ui/ThemeProvider';
import { useTheme, useThemePreference } from '../src/ui/theme';
import { NodeSqliteDriver } from '../test-utils/NodeSqliteDriver';

let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));

const flush = () => new Promise<void>(r => setImmediate(r));

async function mount(store: SqliteRepositories) {
  const seen: { page: string; pref: string; set: (p: 'dark') => void } = {
    page: '',
    pref: '',
    set: () => {},
  };
  const Probe = () => {
    const theme = useTheme();
    const { preference, setPreference } = useThemePreference();
    seen.page = theme.page;
    seen.pref = preference;
    seen.set = setPreference as never;
    return null;
  };
  const element = () => (
    <ThemeProvider settings={store}>
      <Probe />
    </ThemeProvider>
  );
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(element());
    await flush();
  });
  return { seen, tree, element };
}

async function freshStore() {
  const store = new SqliteRepositories(new NodeSqliteDriver());
  await store.runMigrations();
  return store;
}

describe('theme (E03-REQ-08, 09, 10)', () => {
  beforeEach(() => {
    mockScheme = 'light';
  });

  it('defaults to System and follows the device mode at once', async () => {
    const { seen, tree, element } = await mount(await freshStore());
    expect(seen.pref).toBe('system');
    expect(seen.page).toBe('#FFF4EE');
    mockScheme = 'dark';
    await ReactTestRenderer.act(async () => {
      tree.update(element());
    });
    expect(seen.page).toBe('#14110F'); // Restyled without a relaunch.
    expect(seen.pref).toBe('system');
  });

  it('applies a chosen theme at once and applies it again after relaunch', async () => {
    const store = await freshStore();
    const first = await mount(store);
    await ReactTestRenderer.act(async () => {
      first.seen.set('dark');
      await flush();
    });
    expect(first.seen.page).toBe('#14110F'); // Device is light; the choice wins.
    first.tree.unmount();

    const relaunched = await mount(store);
    expect(relaunched.seen.pref).toBe('dark');
    expect(relaunched.seen.page).toBe('#14110F');
  });

  it('falls back to System for an unreadable saved value or a failing store', async () => {
    const store = await freshStore();
    await store.setSetting('theme', 'purple');
    expect((await mount(store)).seen.pref).toBe('system');
    const broken = {
      getSetting: () => Promise.reject(new Error('x')),
      setSetting: () => Promise.reject(new Error('x')),
    };
    const seen = await mount(broken as unknown as SqliteRepositories);
    expect(seen.seen.pref).toBe('system');
  });
});

import type ReactTestRendererType from 'react-test-renderer';

describe('App in a Release build (__DEV__ = false)', () => {
  const original = (global as { __DEV__?: boolean }).__DEV__;
  afterEach(() => {
    (global as { __DEV__?: boolean }).__DEV__ = original;
  });

  it('shows the real app and never loads SpikeApp', async () => {
    (global as { __DEV__?: boolean }).__DEV__ = false;
    const spikeLoaded = jest.fn();
    await jest.isolateModulesAsync(async () => {
      // The real provider waits for a native inset measurement.
      jest.doMock('react-native-safe-area-context', () => ({
        SafeAreaProvider: ({ children }: { children: unknown }) => children,
        SafeAreaView: ({ children }: { children: unknown }) => children,
      }));
      // Real services need native modules; a pending open shows the scanning screen.
      jest.doMock('../src/app/services', () => ({
        createAppServices: () => new Promise(() => {}),
      }));
      jest.doMock('../src/spikes/SpikeApp', () => {
        spikeLoaded();
        return { SpikeApp: () => null };
      });
      // Same module registry as App, so both share one React copy.
      const ReactTestRenderer = require('react-test-renderer');
      const App = require('../App').default;
      let tree!: ReactTestRendererType.ReactTestRenderer;
      await ReactTestRenderer.act(() => {
        tree = ReactTestRenderer.create(<App />);
      });
      expect(JSON.stringify(tree.toJSON())).toContain('Scanning your music');
    });
    expect(spikeLoaded).not.toHaveBeenCalled();
  });
});

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NowPlayingStore } from '../domain/services/NowPlayingStore';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './theme';
import { openFilesApp } from '../adapters/files/NativeFileSystem';
import { createAppServices, type AppServices } from '../app/services';
import { HomeScreen } from './HomeScreen';
import { useLibrary } from './useLibrary';
import { ScanningScreen } from './EmptyState';
import { ImportSheet, ImportToast } from './ImportSheet';
import { useImport } from './useImport';
import { PlaybackToast } from './shell/PlaybackToast';
import { UnplayableProvider } from './songs/UnplayableContext';

function Library({ services }: { services: AppServices }) {
  const { songs, scan, loaded } = useLibrary(services.store, services.scanner);
  const nowPlaying = useMemo(
    () => services.nowPlaying ?? new NowPlayingStore(),
    [services],
  );
  // Restore the last session paused, then save it as it changes (E04-REQ-70, 71).
  const session = services.session;
  useEffect(() => {
    if (!session) {
      return;
    }
    session.start();
    const sub = AppState.addEventListener('change', next => {
      if (next !== 'active') {
        session.saveNow();
      }
    });
    return () => {
      sub.remove();
      session.stop();
    };
  }, [session]);
  // After songs are added the scan picks them up as normal library files (E02-REQ-30).
  const imports = useImport(services.importer, services.incoming, () => {
    services.scanner.requestScan();
  });
  return (
    <UnplayableProvider registry={services.playback?.unplayable}>
      {loaded ? (
        <HomeScreen
          songs={songs}
          scan={scan}
          nowPlaying={nowPlaying}
          notice={services.playback?.notice}
          playlists={services.playlists}
          onOpenFiles={openFilesApp}
          onRetry={() => {
            services.scanner.requestScan();
          }}
        />
      ) : (
        <ScanningScreen />
      )}
      <ImportSheet
        step={imports.step}
        onAdd={imports.add}
        onCancel={imports.cancel}
        onChoose={imports.choose}
        onDismiss={imports.dismiss}
      />
      <ImportToast message={imports.toast} />
      <PlaybackToast notice={services.playback?.notice} />
    </UnplayableProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.page }]}>
      {children}
    </SafeAreaView>
  );
}

/** Opens the database, then shows the first-run flow. A bad database shows a short message (INV-5). */
export function AppRoot({
  create = createAppServices,
}: {
  create?: () => Promise<AppServices>;
}) {
  const [services, setServices] = useState<AppServices | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    create().then(
      s => live && setServices(s),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [create]);

  return (
    <ThemeProvider settings={services?.settings}>
      <Frame>
        {failed ? (
          <View style={styles.center}>
            <Text accessibilityRole="alert" style={styles.text}>
              Sangeet could not open its library. Restart the app.
            </Text>
          </View>
        ) : services ? (
          <Library services={services} />
        ) : (
          <ScanningScreen />
        )}
      </Frame>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  text: { fontSize: 17, textAlign: 'center' },
});

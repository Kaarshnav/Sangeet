import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from './theme';
import { openFilesApp } from '../adapters/files/NativeFileSystem';
import { createAppServices, type AppServices } from '../app/services';
import { HomeScreen } from './HomeScreen';
import { useLibrary } from './useLibrary';
import { ScanningScreen } from './EmptyState';
import { ImportSheet, ImportToast } from './ImportSheet';
import { useImport } from './useImport';

function Library({ services }: { services: AppServices }) {
  const { songs, scan, loaded } = useLibrary(services.store, services.scanner);
  // After songs are added the scan picks them up as normal library files (E02-REQ-30).
  const imports = useImport(services.importer, services.incoming, () => {
    services.scanner.requestScan();
  });
  return (
    <>
      {loaded ? (
        <HomeScreen
          songs={songs}
          scan={scan}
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
    </>
  );
}

/** Opens the database, then shows the first-run flow. A bad database shows a short message (INV-5). */
export function AppRoot(props: { create?: () => Promise<AppServices> }) {
  const theme = useTheme();
  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.page }]}>
      <AppContent {...props} />
    </SafeAreaView>
  );
}

function AppContent({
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

  if (failed) {
    return (
      <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.text}>
          Sangeet could not open its library. Restart the app.
        </Text>
      </View>
    );
  }
  return services ? <Library services={services} /> : <ScanningScreen />;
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

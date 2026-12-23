import { useEffect, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { OpSqliteDriver } from '../adapters/db/OpSqliteDriver';
import { SqliteRepositories } from '../adapters/db/SqliteRepositories';

/** S0.5 harness: write a row, kill the app, relaunch, the row is still there. */
export function DbSpike() {
  const [status, setStatus] = useState('opening...');
  const [repos, setRepos] = useState<SqliteRepositories | null>(null);

  const showError = (e: unknown) =>
    setStatus(`${(e as Error).name}: ${(e as Error).message}`);

  const refresh = async (r: SqliteRepositories) => {
    const ids = await r.trackIds();
    setStatus(
      `schema v${await r.schemaVersion()}, ${ids.length} rows: ${
        ids.join(', ') || '(none)'
      }`,
    );
  };

  useEffect(() => {
    let cancelled = false;
    let driver: OpSqliteDriver | undefined;
    (async () => {
      try {
        driver = await OpSqliteDriver.open();
        if (cancelled) {
          await driver.close();
          return;
        }
        const r = new SqliteRepositories(driver);
        await r.integrityCheck();
        await r.runMigrations();
        setRepos(r);
        await refresh(r);
      } catch (e) {
        showError(e);
      }
    })();
    return () => {
      cancelled = true;
      driver?.close().catch(() => {});
    };
  }, []);

  const insert = async (id: string) => {
    if (!repos) {
      return;
    }
    try {
      const outcome = await repos.insertTrack({
        trackId: id,
        title: id,
        sizeBytes: 1,
        mtimeMs: 1,
      });
      await refresh(repos);
      setStatus(s => `insert ${id}: ${outcome}. ${s}`);
    } catch (e) {
      showError(e);
    }
  };

  return (
    <View style={styles.flex}>
      <Text style={styles.heading}>S0.5 database spike</Text>
      <Button title="Insert Song.mp3" onPress={() => insert('Song.mp3')} />
      <Button
        title="Insert song.mp3 (duplicate)"
        onPress={() => insert('song.mp3')}
      />
      <Button
        title="Insert NFD Café.mp3"
        onPress={() => insert('Cafe\u0301.mp3')}
      />
      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, padding: 12 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  status: { marginTop: 12, color: '#1C1B1F' },
});

import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeTagReader, spikeNative } from '../adapters/tags/NativeTagReader';
import { formatBytes, formatSeconds } from './format';

interface ScanReport {
  files: number;
  read: number;
  failed: { path: string; error: string }[];
  withArt: number;
  listMs: number;
  totalMs: number;
  memBeforeBytes: number;
  memPeakBytes: number;
  memAfterBytes: number;
}

const BATCH = 25;

/**
 * S0.4 harness: time and memory for reading tags of every audio file in
 * Documents. A damaged file is recorded and skipped (INV-5). Results are for
 * the user to copy into docs/spike-s0-4-tags-scan.md; nothing is invented.
 */
export function ScanSpike() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setRunning(true);
    setError(null);
    setReport(null);
    try {
      const reader = new NativeTagReader();
      const memBeforeBytes = await spikeNative.memoryFootprintBytes();
      let memPeakBytes = memBeforeBytes;
      const t0 = Date.now();
      const files = await spikeNative.listAudioFiles(20);
      const listMs = Date.now() - t0;
      const failed: ScanReport['failed'] = [];
      let read = 0;
      let withArt = 0;
      for (let i = 0; i < files.length; i += BATCH) {
        const batch = files.slice(i, i + BATCH);
        const results = await Promise.allSettled(
          batch.map(f => reader.readTags(f.path)),
        );
        results.forEach((res, j) => {
          if (res.status === 'fulfilled') {
            read += 1;
            withArt += res.value.artPath ? 1 : 0;
          } else {
            failed.push({ path: batch[j].path, error: String(res.reason) });
          }
        });
        memPeakBytes = Math.max(
          memPeakBytes,
          await spikeNative.memoryFootprintBytes(),
        );
      }
      const totalMs = Date.now() - t0;
      const memAfterBytes = await spikeNative.memoryFootprintBytes();
      setReport({
        files: files.length,
        read,
        failed,
        withArt,
        listMs,
        totalMs,
        memBeforeBytes,
        memPeakBytes,
        memAfterBytes,
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>S0.4 tags and scan spike</Text>
      <Button
        title={running ? 'Scanning...' : 'Run scan timer'}
        onPress={run}
        disabled={running}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {report ? (
        <View>
          <Text style={styles.line}>Files found: {report.files}</Text>
          <Text style={styles.line}>Tags read: {report.read}</Text>
          <Text style={styles.line}>
            Skipped (errors): {report.failed.length}
          </Text>
          <Text style={styles.line}>With cached art: {report.withArt}</Text>
          <Text style={styles.line}>
            Listing: {formatSeconds(report.listMs)}
          </Text>
          <Text style={styles.line}>
            Total: {formatSeconds(report.totalMs)}
          </Text>
          <Text style={styles.line}>
            Memory before / peak / after: {formatBytes(report.memBeforeBytes)} /{' '}
            {formatBytes(report.memPeakBytes)} /{' '}
            {formatBytes(report.memAfterBytes)}
          </Text>
          {report.failed.map(f => (
            <Text key={f.path} style={styles.error}>
              {f.path}: {f.error}
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 12 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  line: { marginTop: 4, color: '#1C1B1F' },
  error: { marginTop: 4, color: '#B3261E' },
});

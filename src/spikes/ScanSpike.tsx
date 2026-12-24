import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeTagReader, spikeNative } from '../adapters/tags/NativeTagReader';
import { formatBytes, formatSeconds } from './format';
import { startMemorySampler } from './memorySampler';

interface ScanPass {
  read: number;
  failed: { path: string; error: string }[];
  withArt: number;
  scanMs: number;
  memBeforeBytes: number;
  memPeakBytes: number;
  memAfterBytes: number;
  memSampleFailures: number;
}

interface ScanReport {
  files: number;
  listMs: number;
  cold: ScanPass;
  warm: ScanPass;
}

const BATCH = 25;

async function readAll(
  reader: NativeTagReader,
  files: { path: string }[],
): Promise<ScanPass> {
  const memBeforeBytes = await spikeNative.memoryFootprintBytes();
  // Peak memory is sampled on a timer while the scan runs (E01-REQ-14).
  const sampler = startMemorySampler(
    spikeNative.memoryFootprintBytes,
    memBeforeBytes,
  );
  const failed: ScanPass['failed'] = [];
  let read = 0;
  let withArt = 0;
  const t0 = Date.now();
  let memPeakBytes = memBeforeBytes;
  try {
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
    }
  } finally {
    memPeakBytes = sampler.stop();
  }
  const scanMs = Date.now() - t0;
  const memAfterBytes = await spikeNative.memoryFootprintBytes();
  return {
    read,
    failed,
    withArt,
    scanMs,
    memBeforeBytes,
    memPeakBytes,
    memAfterBytes,
    memSampleFailures: sampler.failures(),
  };
}

/**
 * S0.4 harness: time and memory for reading tags of every audio file in
 * Documents, once cold (art cache cleared) and once warm. A damaged file is
 * recorded and skipped (INV-5). Results are for the user to copy into
 * docs/spike-s0-4-tags-scan.md; nothing is invented.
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
      const t0 = Date.now();
      const files = await spikeNative.listAudioFiles(20);
      const listMs = Date.now() - t0;
      await spikeNative.clearArtCache();
      const cold = await readAll(reader, files);
      const warm = await readAll(reader, files);
      setReport({ files: files.length, listMs, cold, warm });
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
        title={running ? 'Scanning...' : 'Run scan timer (cold, then warm)'}
        onPress={run}
        disabled={running}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {report ? (
        <View>
          <Text style={styles.line}>Files found: {report.files}</Text>
          <Text style={styles.line}>
            Listing: {formatSeconds(report.listMs)}
          </Text>
          <PassView title="Cold art run (cache cleared)" pass={report.cold} />
          <PassView title="Warm art run (cache reused)" pass={report.warm} />
          {[
            ...report.cold.failed.map(f => ({ ...f, run: 'cold' })),
            ...report.warm.failed.map(f => ({ ...f, run: 'warm' })),
          ].map(f => (
            <Text key={`${f.run}-${f.path}`} style={styles.error}>
              Skipped ({f.run}) {f.path}: {f.error}
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function PassView({ title, pass }: { title: string; pass: ScanPass }) {
  return (
    <View>
      <Text style={styles.subheading}>{title}</Text>
      <Text style={styles.line}>Tags read: {pass.read}</Text>
      <Text style={styles.line}>Skipped (errors): {pass.failed.length}</Text>
      <Text style={styles.line}>With cached art: {pass.withArt}</Text>
      <Text style={styles.line}>Total: {formatSeconds(pass.scanMs)}</Text>
      <Text style={styles.line}>
        Memory before / peak / after: {formatBytes(pass.memBeforeBytes)} /{' '}
        {formatBytes(pass.memPeakBytes)} / {formatBytes(pass.memAfterBytes)}
      </Text>
      {pass.memSampleFailures > 0 ? (
        <Text style={styles.error}>
          Memory sampling failed {pass.memSampleFailures} times
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 12 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  subheading: { fontSize: 16, fontWeight: '700', marginTop: 12 },
  line: { marginTop: 4, color: '#1C1B1F' },
  error: { marginTop: 4, color: '#B3261E' },
});

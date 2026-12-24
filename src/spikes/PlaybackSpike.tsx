import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  spikePlayer,
  playFile,
  SPIKE_PITCH_ALGORITHM_NAME,
  setSpikeRate,
} from '../adapters/player/SpikePlayer';
import {
  spikeNative,
  type NativeAudioFile,
} from '../adapters/tags/NativeTagReader';
import { toAbsolutePath } from '../domain/paths';

const RATES = [0.5, 1.0, 1.5, 2.0];

/** S0.3 harness: pick a file in Documents, play it, change rate, check lock screen. */
export function PlaybackSpike() {
  const [files, setFiles] = useState<NativeAudioFile[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const currentFile = useRef<string | null>(null);
  const push = useCallback(
    (line: string) =>
      setLog(l =>
        [`${new Date().toISOString().slice(11, 19)} ${line}`, ...l].slice(
          0,
          40,
        ),
      ),
    [],
  );

  useEffect(() => {
    spikeNative
      .listAudioFiles(20)
      .then(setFiles)
      .catch(e => push(`List failed: ${String(e)}`));
    const subs = [
      // Bad files are accepted by add/play and fail later as PlaybackError (INV-5).
      spikePlayer.onError(m =>
        push(`SKIPPED ${currentFile.current ?? 'unknown file'}: ${m}`),
      ),
      spikePlayer.onState(s => push(`state ${s}`)),
    ];
    return () => subs.forEach(s => s.remove());
  }, [push]);

  const play = async (file: NativeAudioFile) => {
    try {
      const docs = await spikeNative.documentsPath();
      currentFile.current = file.path;
      await playFile(toAbsolutePath(docs, file.path), file.path);
      push(
        `playing ${file.path} (pitch algorithm ${SPIKE_PITCH_ALGORITHM_NAME})`,
      );
    } catch (e) {
      // INV-5: a bad file is reported, never a crash.
      push(`SKIPPED ${file.path}: ${String(e)}`);
    }
  };

  const safe = (label: string, action: () => Promise<unknown>) => () =>
    action().catch(e => push(`${label} failed: ${String(e)}`));

  return (
    <View style={styles.flex}>
      <Text style={styles.heading}>S0.3 playback spike</Text>
      <View style={styles.row}>
        <Button
          title="Pause"
          onPress={safe('Pause', () => spikePlayer.pause())}
        />
        <Button
          title="Resume"
          onPress={safe('Resume', () => spikePlayer.resume())}
        />
        <Button
          title="Start"
          onPress={safe('Seek', () => spikePlayer.seekTo(0))}
        />
        <Button
          title="End-2s"
          onPress={safe('Seek', async () => {
            const p = await spikePlayer.getProgress();
            if (p.duration > 2) {
              await spikePlayer.seekTo(p.duration - 2);
            }
          })}
        />
      </View>
      <View style={styles.row}>
        {RATES.map(rate => (
          <Button
            key={rate}
            title={`${rate}x`}
            onPress={() =>
              setSpikeRate(rate)
                .then(() => push(`rate ${rate}`))
                .catch(e => push(`rate failed ${String(e)}`))
            }
          />
        ))}
      </View>
      <Text style={styles.meta}>
        Pitch algorithm: {SPIKE_PITCH_ALGORITHM_NAME}
      </Text>
      <Text style={styles.meta}>
        {files.length} audio files in Documents (tap to play)
      </Text>
      <FlatList
        style={styles.list}
        data={files}
        keyExtractor={f => f.path}
        renderItem={({ item }) => (
          <TouchableOpacity
            accessibilityLabel={`Play ${item.path}`}
            onPress={() => play(item)}
          >
            <Text style={styles.item}>{item.path}</Text>
          </TouchableOpacity>
        )}
      />
      <Text style={styles.meta}>Log</Text>
      {log.map((line, i) => (
        <Text key={`${i}-${line}`} style={styles.log}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, padding: 12 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  meta: { color: '#6B6460', marginVertical: 4 },
  list: { maxHeight: 220 },
  item: { paddingVertical: 6, color: '#1C1B1F' },
  log: { fontFamily: 'Menlo', fontSize: 11, color: '#1C1B1F' },
});

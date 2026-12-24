import {
  ImportService,
  resultMessage,
  withSuffix,
} from '../src/domain/services/ImportService';
import {
  FakeFileSystem,
  FakeImportStorage,
  incoming,
} from '../test-utils/fakes';

function setup(existing: string[] = []) {
  const fs = new FakeFileSystem();
  existing.forEach(name => fs.addFile(name, { size: 111 }));
  const storage = new FakeImportStorage(fs);
  return { fs, storage, service: new ImportService(fs, storage) };
}

const rootFiles = (fs: FakeFileSystem) =>
  [...fs.nodes.keys()].filter(k => !k.includes('/')).sort();

describe('classify (E02-REQ-29, 37, 39)', () => {
  it('marks unsupported and duplicate files', async () => {
    const { service } = setup(['Song one.mp3']);
    const plan = await service.classify(
      incoming('SONG ONE.MP3', 'b.flac', 'c.ogg', 'b.FLAC'),
    );
    expect(plan.supportedCount).toBe(3);
    expect(plan.unsupportedCount).toBe(1);
    // A name equal to an existing one or an earlier one in the batch.
    expect(plan.items.map(i => i.duplicate)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(plan.duplicateCount).toBe(2);
  });

  it('reports no supported file in an all-unsupported batch', async () => {
    const { service } = setup();
    const plan = await service.classify(incoming('a.ogg', 'b.txt'));
    expect(plan.supportedCount).toBe(0);
  });
});

describe('run (E02-REQ-30, 31, 37, 38)', () => {
  it('copies supported files, skips unsupported, never copies them', async () => {
    const { service, fs, storage } = setup();
    const plan = await service.classify(incoming('a.mp3', 'b.m4a', 'c.ogg'));
    const result = await service.run(plan);
    expect(result).toEqual({
      added: 2,
      skipped: 1,
      failed: 0,
      unprocessed: 0,
      storageFull: false,
    });
    expect(resultMessage(result)).toBe('Added 2 songs. 1 skipped');
    expect(rootFiles(fs)).toEqual(['a.mp3', 'b.m4a']);
    expect(storage.log.some(l => l.includes('c.ogg'))).toBe(false);
  });

  it('says "Added 3 songs" without a skipped part', () => {
    expect(
      resultMessage({
        added: 3,
        skipped: 0,
        failed: 0,
        unprocessed: 0,
        storageFull: false,
      }),
    ).toBe('Added 3 songs');
    expect(
      resultMessage({
        added: 1,
        skipped: 0,
        failed: 0,
        unprocessed: 0,
        storageFull: false,
      }),
    ).toBe('Added 1 song');
  });

  it('cancel copies nothing and releases the files', async () => {
    const { service, fs, storage } = setup();
    const plan = await service.classify(incoming('a.mp3'));
    await service.cancel(plan);
    expect(rootFiles(fs)).toEqual([]);
    expect(storage.released).toEqual(['id:a.mp3']);
    expect(storage.log).toEqual([]);
  });

  it('adds nothing for an all-unsupported batch', async () => {
    const { service, fs } = setup();
    const plan = await service.classify(incoming('a.ogg'));
    const result = await service.run(plan);
    expect(result.added).toBe(0);
    expect(rootFiles(fs)).toEqual([]);
  });
});

describe('duplicates (E02-REQ-32 to 36)', () => {
  it('Keep both adds "Song one 2.mp3" and leaves the original', async () => {
    const { service, fs } = setup(['Song one.mp3']);
    const plan = await service.classify(incoming('Song one.mp3'));
    const result = await service.run(plan, { all: 'keep-both' });
    expect(result.added).toBe(1);
    expect(rootFiles(fs)).toEqual(['Song one 2.mp3', 'Song one.mp3']);
    expect((await fs.statFile('Song one.mp3'))?.sizeBytes).toBe(111);
  });

  it('Keep both picks the next free number', async () => {
    const { service, fs } = setup(['Song one.mp3', 'Song one 2.mp3']);
    const plan = await service.classify(incoming('Song one.mp3'));
    await service.run(plan, { all: 'keep-both' });
    expect(rootFiles(fs)).toContain('Song one 3.mp3');
    expect(withSuffix('noext', 2)).toBe('noext 2');
  });

  it('Replace overwrites at the same path', async () => {
    const { service, fs } = setup(['Song one.mp3']);
    const plan = await service.classify(incoming('Song one.mp3'));
    const result = await service.run(plan, { all: 'replace' });
    expect(result.added).toBe(1);
    expect(rootFiles(fs)).toEqual(['Song one.mp3']);
    expect((await fs.statFile('Song one.mp3'))?.sizeBytes).toBe(5000);
  });

  it('Skip copies nothing and counts as skipped', async () => {
    const { service, fs } = setup(['Song one.mp3']);
    const plan = await service.classify(incoming('Song one.mp3', 'new.mp3'));
    const result = await service.run(plan, { perFile: {}, all: 'skip' });
    expect(result).toMatchObject({ added: 1, skipped: 1 });
    expect((await fs.statFile('Song one.mp3'))?.sizeBytes).toBe(111);
  });

  it('applies a choice per file, and "all" to every duplicate', async () => {
    const { service, fs } = setup(['a.mp3', 'b.mp3']);
    const plan = await service.classify(incoming('a.mp3', 'b.mp3'));
    await service.run(plan, {
      perFile: { 'id:a.mp3': 'replace', 'id:b.mp3': 'keep-both' },
    });
    expect(rootFiles(fs)).toEqual(['a.mp3', 'b 2.mp3', 'b.mp3']);
    const again = setup(['a.mp3', 'b.mp3']);
    const p2 = await again.service.classify(incoming('a.mp3', 'b.mp3'));
    await again.service.run(p2, { all: 'keep-both' });
    expect(rootFiles(again.fs)).toEqual([
      'a 2.mp3',
      'a.mp3',
      'b 2.mp3',
      'b.mp3',
    ]);
  });

  it('never overwrites without a choice (E02-REQ-36)', async () => {
    const { service, fs } = setup(['a.mp3']);
    const plan = await service.classify(incoming('a.mp3'));
    const result = await service.run(plan, {});
    expect(result.added).toBe(0);
    expect((await fs.statFile('a.mp3'))?.sizeBytes).toBe(111);
  });

  it('treats two same-named files in one batch as duplicates', async () => {
    const { service, fs } = setup();
    const plan = await service.classify(incoming('a.mp3', 'A.mp3'));
    expect(plan.duplicateCount).toBe(1);
    await service.run(plan, { all: 'keep-both' });
    expect(rootFiles(fs)).toEqual(['A 2.mp3', 'a.mp3']);
  });

  it('keeps both when the existing name is a folder, even if Replace is chosen', async () => {
    const { service, fs } = setup();
    fs.addDir('Mix.mp3');
    const plan = await service.classify(incoming('Mix.mp3'));
    await service.run(plan, { all: 'replace' });
    expect(fs.nodes.get('Mix.mp3')).toEqual({ kind: 'dir' });
    expect(rootFiles(fs)).toContain('Mix 2.mp3');
  });
});

describe('progress and large batches (E02-REQ-40)', () => {
  it('reports progress for each of 100 files, one at a time', async () => {
    const { service, fs, storage } = setup();
    const names = Array.from({ length: 100 }, (_, i) => `s${i}.mp3`);
    const plan = await service.classify(incoming(...names));
    const seen: number[] = [];
    const result = await service.run(plan, {}, p => seen.push(p.done));
    expect(result.added).toBe(100);
    expect(seen[0]).toBe(0);
    expect(seen[seen.length - 1]).toBe(100);
    expect(seen).toHaveLength(101);
    expect(storage.maxActive).toBe(1);
    expect(rootFiles(fs)).toHaveLength(100);
  });

  it('a failing file does not stop the rest', async () => {
    const { service, storage } = setup();
    storage.failing.set('id:b.mp3', 'error');
    const plan = await service.classify(incoming('a.mp3', 'b.mp3', 'c.mp3'));
    const result = await service.run(plan);
    expect(result).toMatchObject({ added: 2, failed: 1, storageFull: false });
    expect(resultMessage(result)).toBe(
      "Added 2 songs. 1 file couldn't be copied",
    );
  });
});

describe('storage full (E02-REQ-41)', () => {
  it('deletes the partial file, stops, and keeps earlier files', async () => {
    const { service, fs, storage } = setup();
    storage.failing.set('id:b.mp3', 'full');
    const plan = await service.classify(incoming('a.mp3', 'b.mp3', 'c.mp3'));
    const result = await service.run(plan);
    expect(result).toMatchObject({ added: 1, storageFull: true });
    expect(rootFiles(fs)).toEqual(['a.mp3']);
    expect(resultMessage(result)).toBe(
      "Your iPhone is full. Added 1 song before it ran out. 2 weren't added.",
    );
    expect(storage.log).not.toContain('copy id:c.mp3');
  });

  it('a failed Replace leaves the original file', async () => {
    const { service, fs, storage } = setup(['a.mp3']);
    storage.failing.set('id:a.mp3', 'full');
    const plan = await service.classify(incoming('a.mp3'));
    await service.run(plan, { all: 'replace' });
    expect((await fs.statFile('a.mp3'))?.sizeBytes).toBe(111);
    expect(rootFiles(fs)).toEqual(['a.mp3']);
  });
});

describe('security-scoped access (E02-REQ-43)', () => {
  it('starts before and stops after each copy, also on failure', async () => {
    const { service, storage } = setup();
    storage.failing.set('id:b.mp3', 'error');
    const plan = await service.classify(incoming('a.mp3', 'b.mp3'));
    await service.run(plan);
    expect(storage.log).toEqual([
      'start id:a.mp3',
      'copy id:a.mp3',
      'stop id:a.mp3',
      'start id:b.mp3',
      'copy id:b.mp3',
      'stop id:b.mp3',
    ]);
  });

  it('counts a refused file as failed and does not stop access it never got', async () => {
    const { service, storage } = setup();
    storage.refused.add('id:a.mp3');
    const plan = await service.classify(incoming('a.mp3'));
    const result = await service.run(plan);
    expect(result.failed).toBe(1);
    expect(storage.log).toEqual(['start id:a.mp3']);
  });
});

describe('fixes from review (story 2.2)', () => {
  it('a per-file answer wins over a later "all" (E02-REQ-35)', async () => {
    const { service, fs } = setup(['a.mp3', 'b.mp3']);
    const plan = await service.classify(incoming('a.mp3', 'b.mp3'));
    await service.run(plan, {
      all: 'replace',
      perFile: { 'id:a.mp3': 'keep-both' },
    });
    expect(rootFiles(fs)).toEqual(['a 2.mp3', 'a.mp3', 'b.mp3']);
    expect((await fs.statFile('a.mp3'))?.sizeBytes).toBe(111);
    expect((await fs.statFile('b.mp3'))?.sizeBytes).toBe(5000);
  });

  it('treats dot-files as unsupported and never copies them', async () => {
    const { service, fs, storage } = setup();
    const plan = await service.classify(incoming('.song.mp3', '._song.mp3'));
    expect(plan.supportedCount).toBe(0);
    await service.run(plan);
    expect(rootFiles(fs)).toEqual([]);
    expect(storage.log).toEqual([]);
  });

  it('never replaces a file this batch just added', async () => {
    const { service, fs } = setup();
    const plan = await service.classify(incoming('a.mp3', 'A.mp3'));
    const result = await service.run(plan, { all: 'replace' });
    expect(result.added).toBe(2);
    expect(rootFiles(fs)).toEqual(['A 2.mp3', 'a.mp3']);
  });

  it('gives the name Keep both will use', async () => {
    const { service } = setup(['Song one.mp3', 'Song one 2.mp3']);
    const plan = await service.classify(incoming('Song one.mp3'));
    expect(plan.items[0].keepBothName).toBe('Song one 3.mp3');
  });

  it('releases only finished files, keeping failed and unreached ones', async () => {
    const { service, storage } = setup(['dup.mp3']);
    storage.failing.set('id:bad.mp3', 'error');
    const plan = await service.classify(
      incoming('ok.mp3', 'bad.mp3', 'dup.mp3', 'x.ogg'),
    );
    await service.run(plan, { all: 'skip' });
    expect(storage.released.sort()).toEqual(
      ['id:dup.mp3', 'id:ok.mp3', 'id:x.ogg'].sort(),
    );
  });

  it('keeps unreached files after storage full', async () => {
    const { service, storage } = setup();
    storage.failing.set('id:b.mp3', 'full');
    const plan = await service.classify(incoming('a.mp3', 'b.mp3', 'c.mp3'));
    const result = await service.run(plan);
    expect(result.unprocessed).toBe(2);
    expect(storage.released).toEqual(['id:a.mp3']);
  });
});

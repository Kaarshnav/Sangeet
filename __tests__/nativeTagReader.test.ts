import { NativeModules } from 'react-native';
import { NativeTagReader } from '../src/adapters/tags/NativeTagReader';
import { FileMissing, UnplayableFile } from '../src/domain/errors';

const modules = NativeModules as Record<string, unknown>;

describe('NativeTagReader', () => {
  afterEach(() => {
    delete modules.TagReader;
  });

  const stub = (readTags: jest.Mock) => {
    modules.TagReader = { readTags };
  };

  it('maps a native UnplayableFile rejection to the typed error', async () => {
    stub(
      jest.fn().mockRejectedValue({ code: 'UnplayableFile', message: 'bad' }),
    );
    await expect(
      new NativeTagReader().readTags('a.mp3'),
    ).rejects.toBeInstanceOf(UnplayableFile);
  });

  it('maps a native FileMissing rejection to FileMissing', async () => {
    stub(jest.fn().mockRejectedValue({ code: 'FileMissing', message: 'gone' }));
    await expect(
      new NativeTagReader().readTags('a.mp3'),
    ).rejects.toBeInstanceOf(FileMissing);
  });

  it('turns a partial native result into nulls', async () => {
    stub(jest.fn().mockResolvedValue({ durationMs: 1234.4, title: 'T' }));
    await expect(new NativeTagReader().readTags('Rock/a.mp3')).resolves.toEqual(
      {
        title: 'T',
        artist: null,
        albumArtist: null,
        album: null,
        trackNo: null,
        discNo: null,
        genre: null,
        durationMs: 1234,
        artPath: null,
      },
    );
  });

  it('uses 0 when the duration is not finite', async () => {
    stub(jest.fn().mockResolvedValue({ durationMs: NaN }));
    expect((await new NativeTagReader().readTags('a.mp3')).durationMs).toBe(0);
  });

  it('reports an invalid path as UnplayableFile without calling native', async () => {
    const readTags = jest.fn();
    stub(readTags);
    await expect(
      new NativeTagReader().readTags('../x.mp3'),
    ).rejects.toBeInstanceOf(UnplayableFile);
    expect(readTags).not.toHaveBeenCalled();
  });

  it('reports a missing native module as UnplayableFile', async () => {
    await expect(
      new NativeTagReader().readTags('a.mp3'),
    ).rejects.toBeInstanceOf(UnplayableFile);
  });
});

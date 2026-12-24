import { Linking, NativeModules } from 'react-native';
import {
  NativeFileSystem,
  openFilesApp,
} from '../src/adapters/files/NativeFileSystem';
import { NativeTagReader } from '../src/adapters/tags/NativeTagReader';
import { parseTrackNumber, withFallbacks } from '../src/domain/tags';
import { tagsOf } from '../test-utils/fakes';

const modules = NativeModules as Record<string, unknown>;
afterEach(() => {
  delete modules.TagReader;
  jest.restoreAllMocks();
});

describe('NativeFileSystem', () => {
  it('maps native listings and a missing file', async () => {
    modules.TagReader = {
      listDirectory: jest.fn().mockResolvedValue({
        id: '1:2',
        entries: [
          {
            name: 'a.mp3',
            kind: 'file',
            sizeBytes: 5,
            mtimeMs: 9,
            id: '1:3',
            notDownloaded: true,
          },
        ],
      }),
      statFile: jest.fn().mockResolvedValue(null),
    };
    const fs = new NativeFileSystem();
    await expect(fs.listDirectory('')).resolves.toEqual({
      id: '1:2',
      entries: [
        {
          name: 'a.mp3',
          kind: 'file',
          sizeBytes: 5,
          mtimeMs: 9,
          id: '1:3',
          notDownloaded: true,
        },
      ],
    });
    await expect(fs.statFile('gone.mp3')).resolves.toBeNull();
  });
});

describe('openFilesApp (E02-REQ-23, 24)', () => {
  it('opens the Files app at the Sangeet folder', async () => {
    modules.TagReader = {
      getDocumentsPath: jest.fn().mockResolvedValue('/var/Documents'),
    };
    const open = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(undefined as never);
    await expect(openFilesApp()).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith('shareddocuments:///var/Documents');
  });

  it('resolves false when iOS refuses or the module is missing', async () => {
    modules.TagReader = { getDocumentsPath: jest.fn().mockResolvedValue('/d') };
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no'));
    await expect(openFilesApp()).resolves.toBe(false);
    delete modules.TagReader;
    await expect(openFilesApp()).resolves.toBe(false);
  });
});

describe('track numbers (E02-REQ-12) and fallbacks (E02-REQ-13)', () => {
  it('stores 3 for "3/12"', () => {
    expect(parseTrackNumber('3/12')).toBe(3);
    expect(parseTrackNumber(' 7 ')).toBe(7);
    expect(parseTrackNumber(4)).toBe(4);
    expect(parseTrackNumber('x')).toBeNull();
    expect(parseTrackNumber(0)).toBeNull();
    expect(parseTrackNumber(null)).toBeNull();
  });

  it('parses a "3/12" track number from the native reader', async () => {
    modules.TagReader = {
      readTags: jest
        .fn()
        .mockResolvedValue({ durationMs: 1, trackNo: '3/12', discNo: '1/2' }),
    };
    const tags = await new NativeTagReader().readTags('a.mp3');
    expect(tags).toMatchObject({ trackNo: 3, discNo: 1 });
  });

  it('fills each missing field on its own', () => {
    expect(
      withFallbacks(
        'Dir/My Song.v2.mp3',
        tagsOf({ title: null, artist: 'A', album: null }),
      ),
    ).toMatchObject({
      title: 'My Song.v2',
      artist: 'A',
      album: 'Unknown album',
    });
  });
});

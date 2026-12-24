import {
  foldTrackKey,
  normalizeRelativePath,
  toAbsolutePath,
  toTrackId,
} from '../src/domain/paths';

describe('paths (AD-5, INV-2)', () => {
  const docs = '/var/mobile/Containers/Data/Application/ABC/Documents';

  it('stores NFC-normalised relative paths', () => {
    const nfd = 'Cafe\u0301/Beyonce\u0301.mp3';
    const id = normalizeRelativePath(nfd);
    expect(id).toBe('Caf\u00e9/Beyonc\u00e9.mp3');
    expect(id).toBe(id.normalize('NFC'));
  });

  it('builds a track id relative to Documents', () => {
    expect(toTrackId(`${docs}/Rock/Song.mp3`, docs)).toBe('Rock/Song.mp3');
  });

  it('tolerates the /private/var alias for the same folder', () => {
    expect(toTrackId(`/private${docs}/a.mp3`, docs)).toBe('a.mp3');
  });

  it('rejects paths outside Documents and traversal', () => {
    expect(() => toTrackId('/tmp/x.mp3', docs)).toThrow();
    expect(() => normalizeRelativePath('../x.mp3')).toThrow();
    expect(() => normalizeRelativePath('')).toThrow();
    expect(() => normalizeRelativePath('a\0b.mp3')).toThrow();
  });

  it('does not rewrite a backslash, which is a valid file name character', () => {
    expect(normalizeRelativePath('Rock/a\\b.mp3')).toBe('Rock/a\\b.mp3');
  });

  it('keeps original case and never stores an absolute path', () => {
    expect(normalizeRelativePath('/Rock//Song.MP3')).toBe('Rock/Song.MP3');
  });

  it('builds the absolute path at runtime from the current Documents', () => {
    expect(toAbsolutePath(`${docs}/`, 'Rock/Song.mp3')).toBe(
      `${docs}/Rock/Song.mp3`,
    );
  });
});

describe('foldTrackKey', () => {
  it('folds non-ASCII case and normalises to NFC', () => {
    expect(foldTrackKey('Ärger.mp3')).toBe(foldTrackKey('ärger.mp3'));
    expect(foldTrackKey('Cafe\u0301.mp3')).toBe('caf\u00e9.mp3');
    const key = foldTrackKey('\u0130.mp3');
    expect(key).toBe(key.normalize('NFC'));
  });
});

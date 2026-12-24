// Pure plan for scripts/generate-test-set.mjs (kept CommonJS so Jest can test it).
const FORMATS = ['mp3', 'm4a', 'flac'];
const FOLDERS = [
  'Rock',
  'Jazz',
  'Classical',
  'Bollywood',
  'Mixed/Live',
  'Mixed/Singles',
];
const TITLES = [
  'Caf\u00e9 del Mar',
  'Zażółć gęślą',
  'Sangeet \u2603',
  'Plain title',
  '\u4f60\u597d',
];

/** Pure: the list of audio files to generate (format, folder, name, tags). */
function planFiles(count = 1000) {
  const plan = [];
  for (let i = 0; i < count; i += 1) {
    const ext = FORMATS[i % FORMATS.length];
    const folder = FOLDERS[i % FOLDERS.length];
    const n = String(i + 1).padStart(4, '0');
    plan.push({
      ext,
      folder,
      name: `track-${n}.${ext}`,
      tags: {
        title: `${TITLES[i % TITLES.length]} ${n}`,
        artist: `Artist ${(i % 37) + 1}`,
        album: `Album ${(i % 91) + 1}`,
        album_artist: `Album Artist ${(i % 37) + 1}`,
        track: String((i % 12) + 1),
        disc: String((i % 2) + 1),
        genre: ['Rock', 'Jazz', 'Classical', 'Filmi'][i % 4],
      },
    });
  }
  return plan;
}

module.exports = { FORMATS, planFiles };

import * as fs from 'node:fs';
import * as path from 'node:path';

/** AD-4 / epic rule: only src/adapters/player imports the audio library. */
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

test('screens, domain and app code never import the audio library', () => {
  const root = path.join(__dirname, '..');
  const offenders = walk(path.join(root, 'src'))
    .filter(f => /\.tsx?$/.test(f))
    .filter(f => !f.includes(`${path.sep}adapters${path.sep}player${path.sep}`))
    .filter(f =>
      fs.readFileSync(f, 'utf8').includes('react-native-track-player'),
    );
  expect(offenders).toEqual([]);
});

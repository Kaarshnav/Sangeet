import * as fs from 'node:fs';
import * as path from 'node:path';
import { planFuzz } from '../scripts/fuzz-set-plan';

describe('fuzz plan (E01-REQ-19)', () => {
  it('is deterministic for a seed and differs across seeds', () => {
    expect(planFuzz(50, 1)).toEqual(planFuzz(50, 1));
    expect(planFuzz(50, 1)).not.toEqual(planFuzz(50, 2));
  });

  it('plans 50 unique files covering all formats and damage kinds', () => {
    const plan = planFuzz(50);
    expect(plan).toHaveLength(50);
    expect(new Set(plan.map(p => p.name)).size).toBe(50);
    expect(new Set(plan.map(p => p.ext))).toEqual(
      new Set(['mp3', 'm4a', 'flac']),
    );
    expect(new Set(plan.map(p => p.kind))).toEqual(
      new Set(['truncated', 'bitflip', 'zero-byte']),
    );
  });
});

describe('licence (E01-REQ-21)', () => {
  const root = path.join(__dirname, '..');
  it('NOTICE names TagLib and MPL-1.1', () => {
    const notice = fs.readFileSync(path.join(root, 'NOTICE'), 'utf8');
    expect(notice).toContain('TagLib');
    expect(notice).toContain('MPL-1.1');
  });
  it('README states the choice and the podspec pins a commit', () => {
    expect(fs.readFileSync(path.join(root, 'README.md'), 'utf8')).toContain(
      'MPL-1.1',
    );
    const spec = fs.readFileSync(
      path.join(root, 'ios/TagLib/TagLib.podspec'),
      'utf8',
    );
    expect(spec).toContain(':commit => ');
    expect(spec).toContain('HAVE_ZLIB=1');
  });
});

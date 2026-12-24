import { planFiles } from '../scripts/test-set-plan';

describe('generate-test-set planFiles', () => {
  const plan = planFiles(1000);

  it('plans 1,000 unique files across all formats and subfolders', () => {
    expect(plan).toHaveLength(1000);
    expect(new Set(plan.map(p => `${p.folder}/${p.name}`)).size).toBe(1000);
    expect(new Set(plan.map(p => p.ext))).toEqual(
      new Set(['mp3', 'm4a', 'flac']),
    );
    expect(new Set(plan.map(p => p.folder)).size).toBeGreaterThan(3);
  });
});

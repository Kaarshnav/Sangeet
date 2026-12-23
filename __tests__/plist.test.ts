import * as fs from 'node:fs';
import * as path from 'node:path';

const plist = fs.readFileSync(
  path.join(__dirname, '..', 'ios', 'Sangeet', 'Info.plist'),
  'utf8',
);

/** FR-01: one Info.plist serves Debug and Release, so check it once. */
function boolKey(key: string): boolean {
  return new RegExp(`<key>${key}</key>\\s*<true/>`).test(plist);
}

test('file sharing keys are true', () => {
  expect(boolKey('UIFileSharingEnabled')).toBe(true);
  expect(boolKey('LSSupportsOpeningDocumentsInPlace')).toBe(true);
});

test('background modes include audio', () => {
  expect(plist).toMatch(
    /<key>UIBackgroundModes<\/key>\s*<array>[\s\S]*?<string>audio<\/string>/,
  );
});

test('Debug and Release build settings share the same plist', () => {
  const pbx = fs.readFileSync(
    path.join(__dirname, '..', 'ios', 'Sangeet.xcodeproj', 'project.pbxproj'),
    'utf8',
  );
  const files = pbx.match(/INFOPLIST_FILE = [^;]+;/g) ?? [];
  expect(new Set(files).size).toBe(1);
  expect(files.length).toBeGreaterThanOrEqual(2);
});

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

test('audio document types let Open in and AirDrop reach Sangeet (E02-REQ-29)', () => {
  const block = plist.match(
    /<key>CFBundleDocumentTypes<\/key>([\s\S]*?)<\/dict>\s*<\/array>/,
  );
  expect(block).not.toBeNull();
  for (const uti of [
    'public.audio',
    'public.mp3',
    'com.apple.m4a-audio',
    'org.xiph.flac',
  ]) {
    expect(block![1]).toContain(`<string>${uti}</string>`);
  }
});

test('the scene delegate queues opened URLs, also on cold start (E02-REQ-42)', () => {
  const scene = fs.readFileSync(
    path.join(__dirname, '..', 'ios', 'Sangeet', 'SceneDelegate.swift'),
    'utf8',
  );
  expect(scene).toContain('connectionOptions.urlContexts');
  expect(scene).toMatch(
    /openURLContexts[\s\S]*IncomingFilesStore\.shared\.add/,
  );
});

test('native import guards: Inbox match, temp sweep, close before resolve', () => {
  const dir = path.join(__dirname, '..', 'ios', 'Sangeet');
  const mod = fs.readFileSync(
    path.join(dir, 'IncomingFilesModule.swift'),
    'utf8',
  );
  const app = fs.readFileSync(path.join(dir, 'AppDelegate.swift'), 'utf8');
  expect(mod).not.toContain('pathComponents.contains("Inbox")');
  expect(mod).toContain('isInboxCopy');
  expect(mod).toMatch(/try output\.close\(\)\s*resolve\(nil\)/);
  expect(mod).toContain('AccessDenied');
  expect(app).toMatch(
    /hasPrefix\("\.sangeet-import-"\) && name\.hasSuffix\("\.part"\)/,
  );
});

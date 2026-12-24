import * as fs from 'node:fs';
import * as path from 'node:path';

/** INV-1 / AD-11: no analytics, crash-reporting, ad or networking SDKs. */
const FORBIDDEN =
  /analytics|firebase|sentry|crashlytics|bugsnag|amplitude|mixpanel|segment|appsflyer|adjust|admob|google-mobile-ads|facebook|onesignal|codepush|appcenter|datadog|posthog|axios|socket\.io|alamofire/i;

const root = path.join(__dirname, '..');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

test('declared dependencies contain no analytics, ad or networking SDK', () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
  );
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  expect(names.filter(n => FORBIDDEN.test(n))).toEqual([]);
});

test('the lockfile (transitive packages) has none either', () => {
  const lock = JSON.parse(
    fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'),
  );
  const names = Object.keys(lock.packages as object)
    .filter(k => k.startsWith('node_modules/'))
    .map(k => k.slice(k.lastIndexOf('node_modules/') + 'node_modules/'.length));
  expect(names.filter(n => FORBIDDEN.test(n))).toEqual([]);
});

test('Podfile pods contain none', () => {
  const podfile = fs.readFileSync(path.join(root, 'ios', 'Podfile'), 'utf8');
  const pods = [...podfile.matchAll(/^\s*pod\s+'([^']+)'/gm)].map(m => m[1]);
  expect(pods).toContain('TagLib');
  expect(pods.filter(n => FORBIDDEN.test(n))).toEqual([]);
});

test('app source makes no direct network calls', () => {
  const offenders = walk(path.join(root, 'src'))
    .filter(f => /\.(ts|tsx)$/.test(f))
    .filter(f =>
      /\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(fs.readFileSync(f, 'utf8')),
    );
  expect(offenders).toEqual([]);
});

test('import code uses no networking (INV-1, story 2.2)', () => {
  const files = [
    'src/domain/services/ImportService.ts',
    'src/adapters/files/NativeImport.ts',
    'src/ui/useImport.ts',
    'src/ui/ImportSheet.tsx',
    'ios/Sangeet/IncomingFilesModule.swift',
  ];
  const NETWORK =
    /\bfetch\(|XMLHttpRequest|WebSocket|URLSession|NSURLConnection|https?:\/\//;
  for (const file of files) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    expect({ file, hit: NETWORK.test(text) }).toEqual({ file, hit: false });
  }
});

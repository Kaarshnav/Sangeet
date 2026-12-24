#!/usr/bin/env node
// Generates the S0.4 / S0.3 spike test set (E01-REQ-15): 1,000 mixed
// MP3/M4A/FLAC files in subfolders plus edge files. Needs ffmpeg on PATH
// (brew install ffmpeg). Usage:
//   node scripts/generate-test-set.mjs --out <dir> [--count 1000]
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  writeFileSync,
  copyFileSync,
  statSync,
  truncateSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { FORMATS, planFiles } = require('./test-set-plan.js');

function parseArgs(argv) {
  const args = { out: null, count: 1000 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out') args.out = argv[++i];
    else if (argv[i] === '--count') args.count = Number(argv[++i]);
  }
  return args;
}

function ffmpeg(args) {
  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', ...args],
    { encoding: 'utf8' },
  );
  return r;
}

function requireFfmpeg() {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    console.error(
      'ffmpeg is required but was not found on PATH. Install it (macOS: brew install ffmpeg) and run again.',
    );
    process.exit(2);
  }
}

function encode(file, secs, freq, tags, extra = []) {
  const meta = Object.entries(tags).flatMap(([k, v]) => [
    '-metadata',
    `${k}=${v}`,
  ]);
  const codec = {
    mp3: ['-c:a', 'libmp3lame', '-b:a', '128k', '-id3v2_version', '3'],
    m4a: ['-c:a', 'aac', '-b:a', '128k'],
    flac: ['-c:a', 'flac'],
  }[file.split('.').pop()];
  return ffmpeg([
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=${freq}:duration=${secs}`,
    ...extra,
    ...codec,
    ...meta,
    file,
  ]);
}

function must(result, what) {
  if (result.status !== 0) {
    console.error(`ffmpeg failed for ${what}: ${result.stderr}`);
    process.exit(3);
  }
}

function main() {
  const { out, count } = parseArgs(process.argv.slice(2));
  if (!out || !Number.isInteger(count) || count < 1) {
    console.error(
      'Usage: node scripts/generate-test-set.mjs --out <dir> [--count 1000]',
    );
    process.exit(1);
  }
  requireFfmpeg();
  const plan = planFiles(count);
  for (const f of new Set(plan.map(p => p.folder)))
    mkdirSync(join(out, f), { recursive: true });
  mkdirSync(join(out, 'Edge'), { recursive: true });

  plan.forEach((p, i) => {
    const secs = i % 50 === 0 ? 120 : 8; // a few longer files for the 30 minute and seek checks
    must(
      encode(join(out, p.folder, p.name), secs, 220 + (i % 60) * 10, p.tags),
      p.name,
    );
    if ((i + 1) % 100 === 0) console.log(`${i + 1}/${count}`);
  });

  // Edge files (INV-5): none of these may crash the scan.
  const edge = join(out, 'Edge');
  writeFileSync(join(edge, 'zero-byte.mp3'), '');
  writeFileSync(join(edge, 'corrupt.mp3'), randomBytes(50_000));
  writeFileSync(join(edge, 'corrupt.m4a'), randomBytes(50_000));
  writeFileSync(join(edge, 'corrupt.flac'), randomBytes(50_000));
  for (const ext of FORMATS) {
    const base = join(edge, `truncated.${ext}`);
    must(encode(base, 20, 440, { title: 'Truncated' }), base);
    truncateSync(base, Math.floor(statSync(base).size / 2));
  }
  // Duplicate content in two folders.
  const first = join(out, plan[0].folder, plan[0].name);
  copyFileSync(first, join(edge, `duplicate-of-${plan[0].name}`));

  // 10 MB embedded picture (noise does not compress), plus a corrupt picture.
  const bigArt = join(edge, 'art-10mb.png');
  must(
    ffmpeg([
      '-f',
      'lavfi',
      '-i',
      'color=c=gray:s=2000x2000,noise=alls=100:allf=t+u',
      '-frames:v',
      '1',
      bigArt,
    ]),
    'big art',
  );
  const badArt = join(edge, 'art-corrupt.jpg');
  writeFileSync(
    badArt,
    Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(2000)]),
  );
  const skippedEdge = [];
  for (const ext of FORMATS) {
    for (const [label, art] of [
      ['bigart', bigArt],
      ['corruptart', badArt],
    ]) {
      const target = join(edge, `${label}.${ext}`);
      const codec = {
        mp3: ['-c:a', 'libmp3lame', '-id3v2_version', '3'],
        m4a: ['-c:a', 'aac'],
        flac: ['-c:a', 'flac'],
      }[ext];
      const r = ffmpeg([
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=330:duration=8',
        '-i',
        art,
        '-map',
        '0:a',
        '-map',
        '1:v',
        ...codec,
        '-c:v',
        'copy',
        '-disposition:v',
        'attached_pic',
        '-metadata',
        `title=${label}`,
        target,
      ]);
      if (r.status !== 0) {
        skippedEdge.push(target);
        console.warn(`Skipped ${target}: ${r.stderr.trim()}`);
      }
    }
  }
  const size = statSync(bigArt).size;
  const problems = skippedEdge.map(t => `edge file not built: ${t}`);
  if (size < 10 * 1000 * 1000)
    problems.push(
      `big art is ${(size / 1048576).toFixed(1)} MB, below the 10 MB target`,
    );
  if (problems.length > 0) {
    console.error(`Incomplete test set:\n- ${problems.join('\n- ')}`);
    process.exit(4);
  }
  console.log(`Done: ${count} audio files plus edge files in ${out}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main();

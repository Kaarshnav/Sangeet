#!/usr/bin/env node
// Generates the E01-REQ-19 fuzz set: 50 truncated, bit-flipped and zero-byte
// files (deterministic seed) plus an MP3 with a zlib-compressed ID3v2.4 frame
// (E01-REQ-20). Sample inputs: pass --mp3, --m4a, --flac, or let ffmpeg make
// them (brew install ffmpeg). Copy the output folder into the app's Documents
// and scan it on the iPhone in Debug and Release. Usage:
//   node scripts/generate-fuzz-set.mjs --out <dir> [--mp3 f] [--m4a f] [--flac f] [--count 50]
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const { planFuzz } = require('./fuzz-set-plan.js');

function parseArgs(argv) {
  const args = { out: null, count: 50, samples: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--count') args.count = Number(argv[++i]);
    else if (['--mp3', '--m4a', '--flac'].includes(a))
      args.samples[a.slice(2)] = argv[++i];
  }
  return args;
}

function makeSample(ext, file) {
  const codec = {
    mp3: ['-c:a', 'libmp3lame', '-id3v2_version', '3'],
    m4a: ['-c:a', 'aac'],
    flac: ['-c:a', 'flac'],
  }[ext];
  const r = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=10',
      ...codec,
      '-metadata',
      'title=Fuzz source',
      file,
    ],
    { encoding: 'utf8' },
  );
  if (r.error || r.status !== 0) {
    console.error(
      `Cannot build a ${ext} sample (is ffmpeg on PATH? brew install ffmpeg), or pass --${ext} <file>.`,
    );
    process.exit(2);
  }
}

function syncsafe(n) {
  return Buffer.from([
    (n >> 21) & 0x7f,
    (n >> 14) & 0x7f,
    (n >> 7) & 0x7f,
    n & 0x7f,
  ]);
}

/** MP3 whose TIT2 frame is zlib-compressed (ID3v2.4 flags: compression + data length). */
function compressedFrameMp3(audio) {
  const text = Buffer.concat([
    Buffer.from([3]),
    Buffer.from('Compressed title \u00e9', 'utf8'),
  ]);
  const body = Buffer.concat([syncsafe(text.length), deflateSync(text)]);
  const frame = Buffer.concat([
    Buffer.from('TIT2'),
    syncsafe(body.length),
    Buffer.from([0x00, 0x09]), // format flags: compression (bit 3) + data length indicator (bit 0)
    body,
  ]);
  const header = Buffer.concat([
    Buffer.from([0x49, 0x44, 0x33, 4, 0, 0]),
    syncsafe(frame.length),
  ]);
  return Buffer.concat([header, frame, audio]);
}

function stripId3v2(buf) {
  if (buf.slice(0, 3).toString() !== 'ID3') return buf;
  const size =
    ((buf[6] & 0x7f) << 21) |
    ((buf[7] & 0x7f) << 14) |
    ((buf[8] & 0x7f) << 7) |
    (buf[9] & 0x7f);
  return buf.slice(10 + size);
}

function damage(entry, src) {
  if (entry.kind === 'zero-byte') return Buffer.alloc(0);
  if (entry.kind === 'truncated')
    return src.slice(0, Math.floor(src.length * entry.keepFraction));
  const out = Buffer.from(src);
  for (const f of entry.flips)
    out[Math.floor(f.at * (out.length - 1))] ^= 1 << f.bit;
  return out;
}

function main() {
  const { out, count, samples } = parseArgs(process.argv.slice(2));
  if (!out || !Number.isInteger(count) || count < 1) {
    console.error(
      'Usage: node scripts/generate-fuzz-set.mjs --out <dir> [--mp3 f] [--m4a f] [--flac f] [--count 50]',
    );
    process.exit(1);
  }
  mkdirSync(out, { recursive: true });
  const src = {};
  const tmp = mkdtempSync(join(tmpdir(), 'sangeet-fuzz-'));
  for (const ext of ['mp3', 'm4a', 'flac']) {
    const file = samples[ext] ?? join(tmp, `sample.${ext}`);
    if (!samples[ext]) makeSample(ext, file);
    src[ext] = readFileSync(file);
  }
  rmSync(tmp, { recursive: true, force: true });
  const fuzzDir = join(out, 'Fuzz');
  mkdirSync(fuzzDir, { recursive: true });
  for (const entry of planFuzz(count)) {
    writeFileSync(join(fuzzDir, entry.name), damage(entry, src[entry.ext]));
  }
  writeFileSync(
    join(out, 'compressed-frame.mp3'),
    compressedFrameMp3(stripId3v2(src.mp3)),
  );
  console.log(
    `Done: ${count} fuzz files in ${fuzzDir}, plus compressed-frame.mp3 (expected title: "Compressed title \u00e9").`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  main();

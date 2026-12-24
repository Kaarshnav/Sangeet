/* eslint-disable no-bitwise */
// Pure, deterministic plan for scripts/generate-fuzz-set.mjs (CommonJS for Jest).
const FORMATS = ['mp3', 'm4a', 'flac'];
const KINDS = ['truncated', 'bitflip', 'zero-byte'];

/** mulberry32: small seeded PRNG so the same seed gives the same plan. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pure: `count` damage recipes. Offsets are fractions of the source size. */
function planFuzz(count = 50, seed = 20261224) {
  const rand = rng(seed);
  const plan = [];
  for (let i = 0; i < count; i += 1) {
    const ext = FORMATS[i % FORMATS.length];
    const kind = KINDS[Math.floor(i / FORMATS.length) % KINDS.length];
    const n = String(i + 1).padStart(2, '0');
    const entry = { ext, kind, name: `fuzz-${n}-${kind}.${ext}` };
    if (kind === 'truncated')
      entry.keepFraction = Math.round(rand() * 90) / 100;
    if (kind === 'bitflip') {
      entry.flips = Array.from({ length: 1 + Math.floor(rand() * 16) }, () => ({
        at: rand(),
        bit: Math.floor(rand() * 8),
      }));
    }
    plan.push(entry);
  }
  return plan;
}

module.exports = { FORMATS, KINDS, planFuzz, rng };

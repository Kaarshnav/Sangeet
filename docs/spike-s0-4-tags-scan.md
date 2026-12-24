# Spike S0.4: tags and scan

**Status: pending device run.** No iPhone and no signing identity were available when the harness was built, so there are no measurements below. Nothing here is a result. Fill it in on a physical iPhone (ideally iPhone 12-class) and note the iOS version.

- Harness: `src/spikes/ScanSpike.tsx` ("Tags and scan" tab, Debug build only) with the native module `ios/Sangeet/TagReaderModule.swift` and `TagLibWrapper.mm`
- Tag library: TagLib 2.3.2 built from source through the local podspec `ios/TagLib/TagLib.podspec`
- Device: _pending_
- iOS version: _pending_
- Date: _pending_
- Tester: _pending_

## Test set

Generate the set with `node scripts/generate-test-set.mjs --out <dir>` (needs ffmpeg; see README). It gives 1,000 files in subfolders plus an `Edge` folder (zero-byte, corrupt, truncated, 10 MB art, corrupt art, duplicate). Copy it into Documents. The generator covers MP3 (ID3v2.3), M4A (MP4 atoms) and FLAC (Vorbis comments), a 10 MB embedded picture, a corrupt picture (a valid JPEG with its body overwritten), a zero-byte file, a truncated file and duplicate content in two folders. Its `Tags` folder adds an ID3v1-only file, an ID3v2.4 file, Latin-1 text, UTF-16 text and a file whose tag duration (99 minutes) disagrees with the audio (10 seconds). Note each in the tag table.

## Scan timing and memory (1,000 files)

The harness runs the scan twice: cold (art cache cleared first) and warm (cache reused). Peak memory is sampled every 100 ms during each run.

Files found and file listing time are measured once, before the cold run: Files found _pending_; File listing time _pending_.

| Measure | Cold art run | Warm art run |
|---|---|---|
| Tags read | pending | pending |
| Skipped with error | pending | pending |
| Total time | pending | pending |
| Memory before / peak / after (MB) | pending | pending |
| Cached art files | pending | pending |
| UI responsive during scan (manual note) | pending | pending |

Targets are not set yet; set them from these numbers (see the architecture spine, "Context").

## Tags per format

| Check | MP3 | M4A | FLAC |
|---|---|---|---|
| Title, artist, album | pending | pending | pending |
| Album artist | pending | pending | pending |
| Track and disc number | pending | pending | pending |
| Genre | pending | pending | pending |
| Duration (tag vs audio) | pending | pending | pending |
| Embedded art extracted and thumbnailed | pending | pending | pending |
| Non-ASCII text correct (no "Ã©" garbling) | pending | pending | pending |
| Huge (10 MB) art does not spike memory | pending | pending | pending |
| Corrupt art: ignored, no crash | pending | pending | pending |
| Corrupt or zero-byte file: skipped, no crash | pending | pending | pending |

## Build notes (from the harness build, not measured)

- TagLib is built from source (2.3.2) through a local podspec because the CocoaPods trunk only offers 1.9.1, whose source repository no longer exists. The podspec downloads TagLib from GitHub at `pod install` time. It is built without zlib, so ID3v2 frames that use compression are not read.
- The module reads the real duration from AVFoundation and keeps TagLib's duration separately (`tagDurationMs`) so a mismatch can be seen.
- Art is decoded at thumbnail size only (256 px) and stored as a JPEG named by the hash of the source bytes under the Caches folder.

## Verdict

_pending_. Decision to record: keep the TagLib module or switch (AD-8). Amend AD-8 in place if the evidence disagrees.

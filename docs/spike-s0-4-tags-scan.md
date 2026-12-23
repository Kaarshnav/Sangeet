# Spike S0.4: tags and scan

**Status: pending device run.** No iPhone and no signing identity were available when the harness was built, so there are no measurements below. Nothing here is a result. Fill it in on a physical iPhone (ideally iPhone 12-class) and note the iOS version.

- Harness: `src/spikes/ScanSpike.tsx` ("Tags and scan" tab, Debug build only) with the native module `ios/Sangeet/TagReaderModule.swift` and `TagLibWrapper.mm`
- Tag library: TagLib 2.3.2 built from source through the local podspec `ios/TagLib/TagLib.podspec`
- Device / iOS version: _pending_
- Date and tester: _pending_

## Test set

Copy about 1,000 files into Documents (a mix of MP3, M4A and FLAC, in subfolders), including: ID3v1, ID3v2.3, ID3v2.4, Latin-1 and UTF-16 tags, MP4 atoms, FLAC Vorbis comments, a 10 MB embedded picture, a corrupt picture, a zero-byte file, a truncated file, duplicate content in two folders, and a file whose tag duration disagrees with the audio.

## Scan timing and memory (1,000 files)

| Measure | Value |
|---|---|
| Files found | pending |
| Tags read | pending |
| Skipped with error | pending |
| File listing time | pending |
| Total time | pending |
| Memory before / peak / after (MB) | pending |
| Cached art files | pending |
| UI responsive during scan (manual note) | pending |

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

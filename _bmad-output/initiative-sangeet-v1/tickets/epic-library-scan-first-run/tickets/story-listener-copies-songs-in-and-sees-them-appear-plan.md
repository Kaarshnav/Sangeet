---
title: 'Listener copies songs in and sees them appear'
type: feature
ticket: 'story-listener-copies-songs-in-and-sees-them-appear'
created: '2026-12-24'
status: built
baseline_revision: 'bf00b01ba1587b53a5b7edc6fd1b2d96db8a5463'
route: full
route_source: pinned
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/empty-state/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md, docs/spike-s0-4-tags-scan.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-01 to E02-REQ-28; INV-1, INV-2, INV-4, INV-5, INV-6, INV-9; OKR-1

**Problem:** Sangeet has a database and tag reader but no scan, so copied songs never reach the library, and Release builds show a placeholder instead of the empty state.

**Approach:** A pure scan service over a file-system port, tag reader and library store keeps the library equal to the files in Documents. A thin native directory lister, the empty, scanning and no-supported-music screens, and a library placeholder replace the Release placeholder.

## Boundaries & Constraints

**Always:** INV-1 no network. INV-2 relative NFC paths only. INV-4 unavailable (not downloaded) files are never read or waited on. INV-5 a damaged file is skipped, never crashes (a file that killed the process is quarantined). INV-6 AA contrast, VoiceOver labels, Dynamic Type, 44pt targets. INV-9 EXPERIENCE.md wins over the mockup. Schema changes by forward-only migration only.

**Never:** Open in or AirDrop import (story 2). Browse screens, dock, mini-player, playback. Deleting or moving user files. Fingerprint matching of renamed files. Writing device results (the 100-file check is hitl).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01/02/03 | Launch or foreground | mp3, m4a, flac, one in subfolder, one .ogg; cached rows | Three listed; .ogg ignored; cached songs available before scan ends | Listing a subfolder fails: its songs are kept |
| REQ-04/10 | Scan requested during scan; slow scan | Two requests mid-scan; clock passes 1 s | Exactly one follow-up scan; progress shown after 1 s only | No error expected |
| REQ-05/06 | Hidden and loops | `.DS_Store`, `._a.mp3`, `.hid/`, folder link to its parent | Ignored; each folder walked once | Depth over 20 not walked |
| REQ-07/08/09 | Partial, changed, twin | Size changes during read; replaced file; equal tags | Skipped, retried next scan; tags re-read; two songs | Unreadable tags skipped |
| REQ-11/12/13 | Tags | Full tags; "3/12"; title only | Fields stored; track 3; per-field fallbacks (file name, Unknown artist, Unknown album) | No error expected |
| REQ-14/15, INV-5 | Bad files | Zero-byte; reader throws; not downloaded; file that crashed a previous run | Skipped, rest listed; not read; quarantined until size or date changes | Never throws out of the scan |
| REQ-16/17/18 | Delete, rename, return | File gone; renamed; restored | Song, favourite and recent removed; one removed and one added; playable again | Failed full listing removes nothing |
| REQ-19/20/21/22 | Screens | Empty; scanning; only .ogg/.wma | Empty state copy without dock; "Scanning your music…" never empty state; "No supported music found" and formats | No error expected |
| REQ-23/24 | Open Files | Tap; open refused | Files opens; button hidden, fallback note shown | Rejection caught |
| REQ-25/26 | First song; delete all | Count 0 to 1; 1 to 0 | Library replaces empty state; empty state returns | No error expected |
| REQ-27, INV-6 | Accessibility | Large text; VoiceOver | Scrolls; options 1 and 2 of 2; mark hidden; button 48pt | No error expected |
| REQ-28, OKR-1 | 100 MP3 files | Copy, open Sangeet | 100 listed (hitl device check) | Not run here |

</frozen-after-approval>

## Code Map

- `src/domain/ports`, `src/domain/paths.ts`, `src/domain/constants.ts` -- ports to extend, key folding, scan limits
- `src/adapters/db/SqliteRepositories.ts`, `src/db/migrations` -- library store; migration 0003
- `ios/Sangeet/TagReaderModule.{swift,m}` -- native additions beside listAudioFiles
- `App.tsx`, `src/spikes/SpikeApp.tsx` -- Release placeholder to replace; Debug harness stays
- `test-utils/NodeSqliteDriver.ts` -- real SQLite for service tests

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/ports/{FileSystem,LibraryStore}.ts`, `src/domain/tags.ts` -- ports; track-number parse and tag fallbacks -- REQ-11..13
- [x] `src/db/migrations/0003_scan_guard.ts` -- in-flight and quarantine tables (forward-only) -- INV-5
- [x] `src/adapters/db/SqliteRepositories.ts` -- upsert, remove with favourites and recents, counts, songs, guard -- REQ-16..18
- [x] `src/domain/services/ScanService.ts` -- walk, diff, read, remove, one-plus-one queue, progress, quarantine -- REQ-01..18
- [x] `src/domain/services/homeScreen.ts` -- screen choice from song count and scan state -- REQ-19, 21, 22, 25, 26
- [x] `ios/Sangeet/TagReaderModule.{swift,m}`, `src/adapters/files/` -- `listDirectory`, `statFile`, iCloud flag, Open Files via Linking -- REQ-05, 15, 23
- [x] `src/adapters/tags/NativeTagReader.ts` -- parse "3/12" -- REQ-12
- [x] `src/ui/*`, `src/app/*`, `App.tsx` -- empty, scanning, unsupported and library screens; foreground scan; replace Release placeholder -- REQ-19..27
- [x] `__tests__/` -- tests for every matrix row -- all
- [ ] Device: copy 100 MP3 files, delete five, rename one, delete all; run 1,000 mixed files and record time and memory -- REQ-28, hitl, a person

**Acceptance Criteria:**
- WHEN the app starts with cached songs, the system shall show them before the first scan ends.
- WHEN a scan lists no songs and finds no files, the system shall show the empty state only after the scan ends.
- IF the root folder cannot be listed, THEN the system shall remove no songs.

## Implementation Notes

- Walk lives in JS (`ScanService`) over a `FileSystem` port; native `listDirectory`/`statFile` return hidden names, link-target identity (device:inode) and an iCloud `notDownloaded` flag. `listAudioFiles` stays for the spike.
- Partial files: size and date are compared with the listing before and after the tag read; a changed or vanished file is skipped and retried. Zero-byte files are skipped unread. There is no "recent mtime" rule, because Finder keeps the original date.
- INV-5 crash isolation: migration 0003 adds `scan_inflight` and `scan_quarantine`. Each read is marked first. A mark left from an earlier run that was read alone means that file is quarantined (skipped until size or date changes); a mark from a concurrent batch makes the files suspects, read one at a time. A user kill during a solo read would wrongly quarantine that file until it changes. Closes the deferred TagLib risk in code, but it is not fuzzed on a device.
- A folder that fails to list keeps its known songs; a failed root listing aborts the scan and removes nothing. Known iCloud-not-downloaded files are kept, not removed.
- Removal deletes favourites and recents explicitly; playlist items have no foreign key, so a returning file is playable and in its playlist again.
- Unsupported-format copy shows the fixed contract line "Not supported: OGG, WMA, Opus", from a fixed list of audio extensions (`UNSUPPORTED_AUDIO_EXTENSIONS`); other files (txt, jpg) do not trigger it. Albums group by album artist, else artist.
- Open Files uses `shareddocuments://<Documents path>` through `Linking.openURL`; any rejection shows the fallback note. Untested on a device (contract Open question).
- No dock or mini-player exists yet, so REQ-19/26 hold by absence. The library is a plain list placeholder for epic 3.
- Release builds render `AppRoot`; Debug shows the spike harness with a new first tab "App". Release `App.tsx` placeholder and its test were replaced.
- Not done here: the 100-file and 1,000-file device runs (hitl), VoiceOver and largest-text manual check, cold-start progress timing on a device.
- Results: tsc, lint clean; jest 14 suites, 89 tests pass; Simulator build succeeded.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): medium 8 patched, low/medium 7 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | A failed scan showed the empty state (REQ-19); now an error screen with Retry. |
| medium | patch | Unreadable folder or failed stat could wipe the library (REQ-16, INV-5); native listing now rejects that folder so songs are kept. |
| medium | patch | iCloud `.icloud` placeholders dropped known songs (REQ-15, INV-4); mapped to the real name, unavailable but kept. |
| medium | patch | A scan request in the idle gap was dropped (REQ-04); fixed. |
| medium | patch | No progress with zero songs (REQ-10); timer-driven progress added. |
| medium | patch | Unsupported-only copy was wrong when supported files were skipped, and the format line differed from the contract (REQ-22); fixed. |
| low | patch | Dark primary now follows EXPERIENCE.md (INV-9); reload race fixed. |
| medium (unverified) | defer | Songs under a folder reached by link depend on listing order; a change reads as remove plus add and drops favourites. |
| medium (unverified) | defer | Stale in-flight crash marks after a database error can quarantine files for one process lifetime. |
| low | defer | Each scan chunk reloads the whole song list (about 250 reloads at 1,000 files); measure on the device 1,000-file run. |
| low | rejected | Zero-byte file keeps its old row; Debug-only duplicate services in the spike tab; cold-start Scanning flash. |

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- On a device: Open Files app opens the Sangeet folder or shows the fallback; the 100-file check above.

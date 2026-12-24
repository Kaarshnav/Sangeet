---
title: 'Developer hardens the tag reader before real libraries are scanned'
type: feature
ticket: 'story-developer-hardens-the-tag-reader-before-real-libraries-are-scanned'
created: '2026-12-24'
status: built
baseline_revision: 'a233cd54925f63256c3bf6df45d4012d797c781b'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context:
  - _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
  - _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md
  - _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-19 to E01-REQ-24; INV-1, INV-2, INV-5

**Problem:** A malformed audio file could crash TagLib in native code, ID3v2 compressed frames are not read (TagLib is built without zlib), the TagLib source comes from a mutable git tag, no licence choice or NOTICE exists, and `COLLATE NOCASE` folds ASCII only, so a case-only rename like `Ärger.mp3` to `ärger.mp3` can leave two rows for one file.

**Approach:** Harden the native wrapper and add a fuzz-set generator for the person to run on the iPhone; build TagLib with zlib and pin it by commit; record MPL-1.1 (chosen from TagLib's LGPL-2.1 / MPL-1.1 dual licence) in a NOTICE and the README; add a Unicode-folded unique track key by migration 0002.

## Boundaries & Constraints

**Always:** INV-1 (no networking, no new SDKs; zlib is the system library), INV-2 (relative NFC paths), INV-5 (bad file skipped with an error record, no crash). Keep tag fields and art cache behaviour from story 1.1 unchanged. Migrations are forward-only (AD-9).

**Never:** The scan feature (epic 2). The Release plist networking key (epic-release-readiness). Device-run results or fuzz verdicts written without device evidence. Changes to story 1.1's harness or reports beyond what this story needs.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-19 | Fuzzed file | Truncated, bit-flipped, zero-byte MP3/M4A/FLAC | Rejected with `UnplayableFile`; scan continues | Error recorded; no crash |
| E01-REQ-20 | Compressed frame | MP3 with a zlib-compressed ID3v2 frame | Frame text read | Undecodable frame ignored, file still read |
| E01-REQ-21 | Licence | Repository root | `NOTICE` names TagLib and MPL-1.1; README states the choice | - |
| E01-REQ-22 | Pin | `pod install` twice | Same TagLib commit both times | Wrong commit fails the install |
| E01-REQ-23 | Case-only name | `Ärger.mp3` then `ärger.mp3` | One row | Second insert returns `duplicate` |
| E01-REQ-24 | Checks | tsc, lint, Jest, Simulator build | All pass | - |

</frozen-after-approval>

## Code Map

- `ios/Sangeet/TagLibWrapper.mm` -- `readTagsAtPath:`; only `catch (...)` for C++ exceptions. Add early rejection of zero-byte and sub-header files, and `@try/@catch` around the call. A native signal cannot be caught, so the device fuzz run is the proof.
- `ios/TagLib/TagLib.podspec` -- source `:tag => 'v2.3.2'`, no zlib. Pin to commit `deadc2990767dfbda0701e0ab35fdeea653db08f` (v2.3.2 peeled), add `HAVE_ZLIB=1` to preprocessor definitions and `z` to libraries, fix the licence field.
- `ios/Podfile.lock` -- refresh after `pod install`; do not hand-edit.
- `ios/Sangeet/TagReaderModule.swift` -- maps wrapper errors to `UnplayableFile`; no change expected.
- `src/db/migrations/0001_init.ts`, `src/db/migrate.ts` -- migration list; add `0002_track_key.ts`: `track_key TEXT`, backfill existing rows, unique index.
- `src/adapters/db/SqliteRepositories.ts` (`insertTrack`, line ~34) -- insert `track_key`; conflict on it returns `duplicate`. `src/domain/paths.ts` holds the NFC helper; add the fold function there.
- `scripts/generate-test-set.mjs`, `scripts/test-set-plan.js` -- story 1.1's generator; the fuzz set reuses its ffmpeg helper or takes sample files as input.
- `README.md` -- licence statement; pinned-versions section.
- Do not touch: `src/spikes/*`, `docs/spike-s0-*.md`.

## Tasks & Acceptance

**Execution:**
- [x] `ios/TagLib/TagLib.podspec` -- pin by commit, enable zlib, correct licence field -- E01-REQ-20, 21, 22
- [x] `ios/Sangeet/TagLibWrapper.mm` -- early rejection of empty or too-short files, Obj-C exception guard -- E01-REQ-19
- [x] `scripts/generate-fuzz-set.mjs` -- build 50 truncated, bit-flipped and zero-byte files from sample MP3/M4A/FLAC inputs; deterministic seed -- E01-REQ-19
- [x] `src/domain/paths.ts`, `src/db/migrations/0002_track_key.ts`, `src/db/migrate.ts`, `src/adapters/db/SqliteRepositories.ts` -- Unicode-folded unique key -- E01-REQ-23
- [x] `NOTICE`, `README.md` -- TagLib, MPL-1.1, choice stated -- E01-REQ-21
- [x] `__tests__/` -- fold function, migration 0002 with backfill, case-only duplicate insert, fuzz plan determinism, NOTICE names TagLib -- E01-REQ-21, 23
- [ ] HITL, person: run `pod install` twice, run the fuzz set on an iPhone in Debug and Release, run the compressed-frame fixture -- E01-REQ-19, 20, 22

**Acceptance Criteria:**
- E01-REQ-19: WHEN the reader meets a malformed file, it shall reject it with `UnplayableFile` and the scan shall continue.
- E01-REQ-20: WHEN an MP3 holds a compressed ID3v2 frame, the reader shall return its text.
- E01-REQ-22: WHEN `pod install` runs, it shall fetch the pinned commit only.
- E01-REQ-23: WHEN two paths differ only in letter case, including non-ASCII, the repository shall hold one row.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (quick): medium 2, low 5, info 3. Native crash safety (E01-REQ-19) and compressed frames (E01-REQ-20) can only be proven on a device.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Fuzz generator left valid ffmpeg samples in the output folder; samples now go to a temp folder that is removed. |
| medium | patch | `foldTrackKey` could return non-NFC text after lowercasing; NFC applied again, test added. |
| low | patch | Stale comment in 0001_init; inline require in paths test; README paragraph under Licence and overclaiming fuzz check; all fixed. |
| medium (unverified) | defer | Migration 0002 deletes the later row when two existing rows fold to one key, dropping favourites/recents (cascade) and leaving playlist items unavailable. Only dev databases can hit this before epic 2 ships; settle by checking no release DB exists. |
| low | defer | Final-sigma and ß/SS are not folded by `toLowerCase`; very rare in file names. |
| low | rejected | `track_key` nullable: `insertTrack` is the only writer in src. |
| low | rejected | 16-byte threshold arbitrary and Obj-C guard weak: the plan asked for them; the device run is the proof. |
| info | none | Podspec checks are string matches; `pod install` twice and the device runs stay with the person. |

## Design Notes

`track_key` = `normalize('NFC').toLowerCase()` of the relative path, using JS full Unicode folding (SQLite NOCASE is ASCII only and cannot be extended in op-sqlite). `track_id` keeps its original case for display and playback. APFS is case-insensitive and normalization-insensitive, so the first-seen spelling wins.

MPL-1.1 chosen over LGPL-2.1: file-level copyleft, and static linking on iOS is awkward under LGPL.

## Verification

**Commands:**
- `npx tsc --noEmit`, `npm run lint`, `npm test` -- expected: all pass
- `cd ios && bundle exec pod install` twice -- expected: same TagLib commit in `Podfile.lock`
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: succeeds

**Manual checks (device):**
- Scan the 50-file fuzz set on an iPhone in Debug and Release; each bad file listed as skipped, no crash.

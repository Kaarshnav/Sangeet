---
title: 'Developer proves playback, tags and data on a real iPhone'
type: feature
ticket: 'story-developer-proves-playback-tags-and-data-on-a-real-iphone'
created: '2026-12-24'
status: built
baseline_revision: 'ff629e0fffc2980a32b842fb95420520ce091deb'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - docs/spike-s0-3-playback.md
  - docs/spike-s0-4-tags-scan.md
  - _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
  - _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md
  - _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-01 to E01-REQ-18; OKR-2; INV-1, INV-2, INV-5

**Problem:** The spike harness has never run on a real iPhone, and three harness gaps would skew the numbers: peak memory is sampled only between batches, cold and warm art cache are not separated, and the pitch algorithm is unset. There is no generator for the 1,000-file test set. Both spike reports still read "pending".

**Approach:** The agent fixes the harness gaps (REQ-14) and adds the test-set generator (REQ-15), then prepares the reports for device entry. A person runs the checks on an iPhone (hitl) and the results, verdicts and any AD-4/AD-8 amendment are written only from that evidence (REQ-01 to 13, 16 to 18).

## Boundaries & Constraints

**Always:** INV-1 (no network code or SDKs added), INV-2 (paths stay relative to Documents), INV-5 (bad files skipped, recorded, no crash). Harness stays Debug-only. On a failed check, name it in the report and try the AVAudioEngine fallback of AD-4 before any format leaves v1.

**Never:** Write a pass, fail or verdict without device evidence. Change the scaffold, database layer or ports accepted in plan-1. Build finished screens, the scan feature or the playback service (later epics). Harden the tag reader, enable zlib, pin TagLib or add NOTICE (story 1.2).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-14 | Scan run | 1,000 files, timer running | Peak memory sampled on a timer during the scan; cold and warm art timings shown separately; pitch algorithm shown | Sampling failure is shown, scan continues |
| E01-REQ-15 | Generate set | Run generator | 1,000 mixed MP3/M4A/FLAC files in subfolders plus corrupt, truncated, zero-byte and 10 MB-art files | Missing encoder tool: stop with a clear message naming it |
| E01-REQ-12 / INV-5 | Bad file in scan | Corrupt, truncated, zero-byte file | Skipped, error recorded, scan completes | Listed under skipped |
| E01-REQ-16 / 17 / 18 | Report review | Both reports after device run | No `pending` rows; verdict lines; failures name the fallback | Rows with no evidence stay `pending`, build is not complete |
| E01-REQ-01 to 11, 13 | Device checks | Debug build on iPhone | Results recorded per format with device, iOS version, date | Failure follows the AD-4 fallback rule |

</frozen-after-approval>

## Code Map

- `src/spikes/ScanSpike.tsx` -- scan harness; peak memory sampled only between batches (line ~59). Add a timer sample and cold/warm art runs; keep the failed-file list.
- `src/spikes/PlaybackSpike.tsx`, `src/adapters/player/SpikePlayer.ts` -- playback harness; `playFile` adds a track with no pitch algorithm set. Set it on the track and surface the value in the UI/log.
- `ios/Sangeet/TagReaderModule.swift` -- `readTags`/`cacheThumbnail` (art cached by SHA-256 under Caches/art); `memoryFootprintBytes` reused. Cold run needs a way to clear the art cache (spike-only native helper).
- `src/adapters/tags/NativeTagReader.ts` -- `spikeNative` helpers; extend for the cache clear.
- `src/spikes/format.ts` -- shared formatting for the report numbers.
- `docs/spike-s0-3-playback.md`, `docs/spike-s0-4-tags-scan.md` -- all rows `pending`; REQ-16 to 18 outputs. Edit only with device evidence.
- `README.md` -- "Spike harness" and "Files app folder" notes carry `[Verify on device]` markers; update from device findings.
- No `scripts/` folder, no ffmpeg/flac/lame on this Mac (only `afconvert`): the generator needs ffmpeg as a documented prerequisite.
- Do not touch: `src/db`, `src/domain/ports`, `__tests__/db.test.ts`, `ios/TagLib/`.

## Tasks & Acceptance

**Execution:**
- [x] `scripts/generate-test-set.mjs` -- build the 1,000-file mixed set plus edge files with ffmpeg and plain file writes; fail clearly if ffmpeg is missing -- E01-REQ-15
- [x] `src/spikes/ScanSpike.tsx`, `src/adapters/tags/NativeTagReader.ts`, `ios/Sangeet/TagReaderModule.swift` -- timer-based peak memory; cold then warm art run with the cache cleared between; show both timings -- E01-REQ-14
- [x] `src/adapters/player/SpikePlayer.ts`, `src/spikes/PlaybackSpike.tsx` -- set and display the pitch algorithm -- E01-REQ-14
- [x] `__tests__/` -- unit-test the memory sampler and any pure helper added -- keeps checks green
- [x] `README.md`, `docs/spike-s0-*.md` -- document the generator and run steps; add device, iOS version, date fields and a Files "Open Files" row to fill -- E01-REQ-03
- [ ] HITL, person: sign and install the Debug build, run all manual checks and the scan, fill both reports, record verdicts, amend AD-4/AD-8 if evidence disagrees -- E01-REQ-01 to 13, 16 to 18

**Acceptance Criteria:**
- E01-REQ-14: WHEN the scan runs, the harness shall sample peak memory on a timer and report cold and warm art timings separately.
- E01-REQ-15: WHEN the generator runs, it shall produce 1,000 mixed files and the edge files, or stop naming the missing tool.
- E01-REQ-16/17/18: WHEN the device run is complete, each report shall hold pass or fail with a note per row, a verdict, and a named fallback for any failure.

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (quick): high 0, medium 3, low 5, false 2, other 1.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Generator skipped edge files with a warning and exited 0; now exits 4 listing missing edge files or art under 10 MB. |
| medium | patch | Doc claimed test-set coverage the generator lacks (ID3v1, v2.4, UTF-16, duration mismatch); doc now says what is generated and what to add by hand. |
| medium | patch | Warm-run skipped files were counted but not named (INV-5); harness now lists cold and warm skips. |
| low | patch | S0.4 table had listing time and files found per run, but the harness measures them once; moved out of the per-run columns. |
| low | patch | Garbled Test set sentence fixed with the coverage change. |
| low | patch | Pitch line sat among device results in the S0.3 header; moved to build notes as a setting. |
| low | rejected | memBefore/memAfter unguarded reads: spike harness, a failure shows as an error, fix adds guards. |
| low | rejected | Sampler can overlap slow reads: 100 ms native call is fast; fix adds complexity. |
| low | rejected | Tests lack edge-file and missing-ffmpeg checks: the ffmpeg path was run by hand (exit 2); edge files need ffmpeg. |
| false | - | clearArtCache not Debug-only: sibling spike helpers share the module and the JS caller is stripped from Release. |
| false | - | tsc and allowJs for the test: `npx tsc --noEmit` passes. |
| info | none | REQ-01 to 13 and 16 to 18 are unmet until the device run, by design. |

## Design Notes

Timer sampling: `setInterval` every 100 ms calling `memoryFootprintBytes`, cleared in `finally`, peak = max of samples. The cold run clears `Caches/art` first, the warm run reuses it.

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all tests pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: build succeeds
- `node scripts/generate-test-set.mjs --out <dir>` -- expected: 1,000 audio files plus edge files

**Manual checks (device):**
- Both reports in `docs/` have no `pending` row and carry verdicts; lock-screen check repeated after 30 minutes paused (risk high).

---
title: 'Foundation and risk spikes (epic 1: S0.1-S0.5)'
type: feature
ticket: 'epic-foundation-spikes'
created: '2026-12-23'
status: built
baseline_revision: 'c9fa775ffa6836c6d4747f32a6a80af621dbf406'
route: full
route_source: pinned
risk: high
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
review_loop_iteration: 0
context:
  - _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
  - _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
  - _bmad-output/branding/DESIGN.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** CAP-1, OKR-2, INV-1, INV-2, INV-5 (stories S0.1-S0.5; FR-01, NFR-02, NFR-03, NFR-05, NFR-06)

**Problem:** No code exists. Playback, tag reading and the database are unproven, and every later epic copies the choices made here.

**Approach:** Scaffold a bare React Native TypeScript iOS app at the repo root, expose Documents in Files, add the SQLite layer with versioned migrations behind a port, and write a debug-only spike harness (track-player playback, native TagLib tag reader, 1,000-file scan timer). No device or signing is available now, so the harness is built and simulator-checked, and device results are filled into the two spike reports later by the user.

## Boundaries & Constraints

**Always:**
- INV-1: no network requests, no analytics or ad SDKs; check each added dependency for networking code.
- INV-2: store track paths relative to Documents (NFC-normalised, case-insensitive unique index).
- INV-5: unplayable or damaged files are skipped with a short message, never a crash.
- Layering per AD-1/AD-4/AD-8: only `src/adapters` and `ios/` import native-backed libraries; domain code gets ports by injection.
- Identity: display name Sangeet, bundle id `com.rajneesh.sangeet`, project at repo root, iOS only, TypeScript strict, no Expo.
- Exact dependency versions pinned; only versions that build are kept.
- Spike harness is debug-only and absent from Release builds.

**Never:**
- No finished screens (epic 3), no scan feature (epic 2), no playback service or session logic (epic 4).
- No equalizer, no sorting, no network use, no Samsung assets.
- No claim that S0.3/S0.4 passed without device evidence; no invented measurements.
- No automatic database backup.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| NFR-02 | Clean build | Fresh clone, README steps | App builds for Simulator and iPhone 12-class | README names missing Xcode/Node/CocoaPods and how to fix |
| FR-01 | Files visibility | Release and Debug Info.plist | `UIFileSharingEnabled` and `LSSupportsOpeningDocumentsInPlace` true in both | Folder may only show after first launch or when non-empty: app writes a small readme on first launch; documented as [Verify] |
| NFR-06 | Restart | Rows written, app relaunched | Rows still present | Integrity check fails: report `DbCorrupt` |
| NFR-05 / INV-2 | Path case and Unicode | `Song.mp3` vs `song.mp3`; NFD name | One row; stored NFC relative path | Duplicate insert is rejected, not duplicated |
| NFR-06 | Migration | DB at user_version N with data | Migrates to N+1 in a transaction, data kept | Failure rolls back, version unchanged |
| NFR-06 | Crash mid-write | Multi-row write aborted | No half-written rows | Transaction rolls back |
| INV-5 | Bad file in spike | Corrupt or zero-byte audio/tag file | Skipped, error recorded in results | No crash |
| INV-1 | Network | Release build | No Metro or dev server connection, no network libs | n/a |

</frozen-after-approval>

## Code Map

- No app code exists; greenfield. Baseline is planning docs only.
- `_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md` -- target folders (`src/domain`, `src/adapters`, `src/db`, `src/ui`, `ios/`), AD-1, AD-4, AD-5, AD-8, AD-9, conventions, stack versions (npm 2026-12-23, provisional).
- `_bmad-output/sangeet-v1-docs/05-story-edge-cases.md` (S0.1-S0.5) -- per-story edge cases.
- Toolchain: Xcode 27.3, Node 22.23.4, watchman present, CocoaPods not set up (ruby via asdf; use bundler). No signing identity.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `ios/`, `tsconfig.json`, `.eslintrc`, `.prettierrc`, `.gitignore` -- scaffold bare RN CLI TypeScript project named Sangeet, bundle id `com.rajneesh.sangeet`, strict TS, lint and format -- S0.1
- [x] `ios/Sangeet/Info.plist`, `PrivacyInfo.xcprivacy` -- file-sharing keys, `UIBackgroundModes: audio`, privacy manifest; first-launch readme in Documents -- S0.2, AD-11
- [x] `README.md` -- build steps, pinned versions, iOS deployment target vs iPhone 12, Files folder tester notes, spike run instructions -- S0.1, S0.2
- [x] `src/db/schema.ts`, `src/db/migrations/0001_init.ts`, `src/db/migrate.ts` -- tracks, albums, artists, playlists, playlist_items, favourites, recents, session_snapshot; `PRAGMA user_version`; transactional forward-only runner; integrity check -- S0.5, AD-6, AD-9
- [x] `src/domain/ports/*`, `src/adapters/db/*` -- Repositories and TagReader ports, op-sqlite adapter, typed errors -- AD-1, conventions
- [x] `src/domain/paths.ts` + Jest tests -- NFC relative-path helper; migration, restart, case and rollback tests against a fake or in-memory DB -- S0.5, NFR-05
- [x] `ios/Sangeet/TagReader*.swift` + bridge, `src/adapters/tags/*` -- TagLib-based reader (title, artist, album artist, album, track, disc, genre, duration, art cache file) -- S0.4, AD-8
- [x] `src/spikes/PlaybackSpike.tsx`, `src/spikes/ScanSpike.tsx`, debug entry -- track-player screen (MP3/M4A/FLAC, lock screen, rate 0.5-2.0) and 1,000-file scan with time and memory capture -- S0.3, S0.4
- [x] `docs/spike-s0-3-playback.md`, `docs/spike-s0-4-tags-scan.md` -- result templates per format, marked pending device run -- S0.3, S0.4

**Acceptance Criteria:**
- NFR-02: WHEN `npm run ios` runs on the Simulator, the app shall build and launch.
- NFR-02: WHEN TypeScript, lint and Jest run, the system shall pass with strict mode on.
- FR-01: WHEN the Debug and Release plists are inspected, both shall contain the file-sharing keys.
- NFR-06: WHEN rows are written and the app restarts, the rows shall remain.
- NFR-05: WHEN a track path is stored, the system shall hold the NFC-normalised path relative to Documents.
- NFR-06: WHEN a migration fails, the system shall roll back and keep prior data.
- INV-1: WHEN dependencies are audited, no analytics, ad or networking SDK shall be present.
- OKR-2: WHEN a device run is done by the user, the reports shall hold per-format results; until then they shall read "pending".

## Implementation Notes

## Plan Change Log

## Review Triage Log

Pass 1 (thorough, 4 lenses): high 1, medium 9, low 4, false 0, maybe-false 4. Routes: patch 14 groups, defer 6, rejected 4.

| Verdict | Route | Finding and evidence |
|---|---|---|
| high | patch | No `registerPlaybackService`: `grep` finds none in `index.js`/`src`; lock-screen remote commands unhandled, S0.3 would fail spuriously. Register a service handling play, pause, next, previous, seek. |
| medium | patch | `ready ??=` in SpikePlayer caches a rejected `setupPlayer` forever (SpikePlayer.ts:16). Reset on failure, tolerate "already initialized". |
| medium | patch | `encodeURI` leaves `#` and `?` (SpikePlayer.ts:42). Encode per path segment. |
| medium | patch | Corrupt files: add/play resolve, failure arrives as PlaybackError event, so INV-5 "SKIPPED" path rarely fires. Log PlaybackError events against the file. Pause/Resume/seek buttons and DbSpike insert lack catch. |
| medium | patch | NativeTagReader: `normalizeRelativePath` outside try (plain Error escapes), NaN duration if absent; no test. Fix and add error-mapping test. |
| medium | patch | Art cache write not atomic; partial JPEG reused (TagReaderModule.swift cacheThumbnail). Temp file plus rename, delete on failure. |
| medium | patch | `listAudioFiles` symlink resolution gives wrong relative path; native `readTags` accepts `..` segments. Use unresolved URLs, skip symlinks, confine to Documents. |
| medium | patch | OpSqliteDriver leaks handle if pragma fails and maps every open failure to DbCorrupt. Close handle, DbCorrupt only for corrupt/notadb codes. |
| medium | patch | Tests miss: Release (`__DEV__` false) drops harness; plist keys; INV-1 only reads package.json. Add plist and App `__DEV__=false` tests; extend INV-1 to Podfile, lockfile and `fetch`/`XMLHttpRequest` in src. |
| medium | patch | "Exact versions pinned" false: carets in package.json (safe-area-context, typescript, devDependencies). Pin to installed versions. |
| low | patch | `engines` allows Node 22.11 where `node:sqlite` is flagged; set >=22.13.0. |
| low | patch | migrate.ts coerces non-number `user_version` to 0; `paths.ts` rewrites backslash and accepts NUL; prefer front-cover art; `.bundle/config` machine-specific; LaunchScreen template text. |
| medium | defer | `NSAllowsLocalNetworking` true in Release plist. Debug/Release plist split needs Xcode config work; settle with the Release epic (S7.2). |
| medium (unverified) | defer | NOCASE folds ASCII only, so non-ASCII case variants make two rows. Needs device check of iOS case behaviour (spine marks [Verify]). |
| medium | defer | TagLib podspec: licence choice not recorded, source from mutable tag with no checksum, built without zlib, no NOTICE. |
| low | defer | Spike measurement: memory sampled only between batches, no cold/warm cache split, no test-set generator, no S0.2/S0.5 result doc, sync `AVURLAsset.duration`. |
| low | defer | TagLib may crash on malformed files (signal, not exception); needs hardening and device fuzzing. |
| low | defer | PlaybackSpike pitchAlgorithm not set, so S0.3 pitch rows measure the library default; record in report. |
| low | rejected | Unused `SCAN_MAX_DEPTH`/schema constants, StatusBar style, RN SafeAreaView, iPad orientations, NodeSqliteDriver nested transactions: cosmetic or harness-only, fix adds complexity. |
| maybe-false | rejected | "Release contains none of the spike code" vs native modules linked: README claim is about JS; no defect shown. |
| maybe-false | rejected | Non-normalised playlist_items.track_id: no playlist writer exists yet (epic 5); low. |

## Design Notes

- Scaffold with the RN community CLI template; adopt the TypeScript version the template supports rather than the registry's latest. Pin what builds.
- Port stays thin: `Repositories` exposes `runMigrations`, `transaction`, `integrityCheck`; columns are minimal and extended by later epics (AD deferred decision).
- Fallback: if react-native-track-player does not build on the chosen RN, record it in the S0.3 report and stub the harness; do not substitute a custom engine in this epic.

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `bundle exec pod install --project-directory=ios` -- expected: succeeds
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- Launch on Simulator; debug spike screen opens; Release plist contains both Files keys.
- Device-only items (S0.3, S0.4 results, Files folder visibility) stay marked pending in the reports.

---
title: 'Listener receives songs by Open in and AirDrop'
type: feature
ticket: 'story-listener-receives-songs-by-open-in-and-airdrop'
created: '2026-12-24'
status: built
baseline_revision: '4108fcd560e6991a78c1fb6ea4317e94b5b8d373'
route: full
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/pickers-and-import/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-29 to E02-REQ-44; INV-1, INV-2, INV-6, INV-9

**Problem:** Files sent by Open in or AirDrop never reach the library: Sangeet declares no document types, receives no URLs and has no import flow.

**Approach:** A pure import service over a file-system port and a storage port classifies a batch, resolves duplicate names by listener choice and copies in turn with progress. Native code queues received URLs (cold start included), guards security-scoped access and copies in chunks; an import sheet follows the UX contract and a scan is requested afterwards.

## Boundaries & Constraints

**Always:** INV-1 no network and no new dependency. INV-2 imported files land in Documents with relative NFC names. INV-6 VoiceOver focus kept in the sheet, Dynamic Type, 44pt targets. INV-9 EXPERIENCE.md wins over the mockup. A file is never overwritten without the listener's choice; a copy goes to a hidden temp name first, then moves into place. Security-scoped access starts before and stops after each copy.

**Never:** Changing the scan. Playlist and favourite sheets. Copying an unsupported file. Deleting user files other than a partial copy and the app's own Inbox leftovers. Writing device results.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-29/30/31 | Three new songs | Sheet "Add 3 songs to Sangeet?" with the list; Add, then Cancel | Add copies three, toast "Added 3 songs", scan requested; Cancel copies nothing | No error expected |
| REQ-32/33/36 | Duplicate name | "Song one.mp3" exists; Keep both | Copied as "Song one 2.mp3" (next free number); existing untouched | No choice given means Skip, never overwrite |
| REQ-34 | Replace | Same name; Replace | File replaced at the same path, so playlists and favourites keep working | Failed copy leaves the original |
| REQ-32/35 | Skip, apply to all | Two duplicates; Skip, tick "Do this for all 2 duplicates" | Choice applied to both, no second question | No error expected |
| REQ-37/38 | Unsupported in batch | Two mp3 and one .ogg | Ogg marked "Not supported. Sangeet plays MP3, M4A and FLAC.", not copied; "Added 2 songs. 1 skipped" | No error expected |
| REQ-39 | All unsupported | Only .ogg files | "None of these files can be added." with OK only | No error expected |
| REQ-40 | 100 files | One batch | Copies one by one, progress "n of 100" updates, UI stays responsive | A failing file does not stop the rest |
| REQ-41 | Storage full | Copy fails with storage full | Error shown, partial temp file deleted, batch stops, earlier files kept | Original of a Replace untouched |
| REQ-42 | Cold start | Open in launches app | Queued URLs delivered after launch; library shown with the sheet over it | No error expected |
| REQ-43 | Protected location | File outside the app | Access started before copy, stopped after, also on failure | Access refused: that file counts as failed |
| REQ-44 | Accessibility | VoiceOver, largest text | Sheet modal, focus moves to its title, scrolls, buttons at least 44pt | No error expected |
| INV-1 | Offline | Dependencies and sources | No networking code or package added | Test fails if one appears |

</frozen-after-approval>

## Code Map

- `src/domain/services/ScanService.ts`, `src/ui/AppRoot.tsx`, `src/app/services.ts` -- scan to trigger, library host, composition root
- `src/domain/ports/FileSystem.ts`, `src/domain/constants.ts`, `src/domain/paths.ts` -- root listing, supported extensions, folded names
- `ios/Sangeet/{SceneDelegate,TagReaderModule}.swift`, `Info.plist`, `Sangeet.xcodeproj` -- URL entry points, native module pattern
- `test-utils/fakes.ts` -- fake file system to extend
- `ios/Sangeet/IncomingFilesModule.{swift,m}` -- new native module

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/ports/ImportStorage.ts`, `src/domain/errors.ts` -- port (access, copyIn, moveInto, remove, release) and `StorageFull` -- REQ-41, 43
- [x] `src/domain/services/ImportService.ts` -- classify, duplicate names, run with progress, cleanup, result copy -- REQ-29..41, 43
- [x] `ios/Sangeet/IncomingFilesModule.{swift,m}`, `SceneDelegate.swift`, `Sangeet.xcodeproj`, `Info.plist` -- document types, URL queue and event, scoped access, chunked copy, Inbox cleanup -- REQ-29, 42, 43
- [x] `src/adapters/files/NativeImport.ts`, `src/app/services.ts` -- adapter, event source, wiring -- REQ-42
- [x] `src/ui/ImportSheet.tsx`, `src/ui/useImport.ts`, `src/ui/AppRoot.tsx` -- sheet, steps, progress, toast, scan after import -- REQ-29..40, 42, 44
- [x] `test-utils/fakes.ts`, `__tests__/` -- tests for every matrix row -- all
- [ ] Device: AirDrop three songs and one .ogg with Sangeet closed, then a duplicate with Keep both; 100 files; a file from a protected location; VoiceOver and large text -- REQ-40, 42, 43, 44, hitl, a person

**Acceptance Criteria:**
- WHEN a batch is received while the sheet is open, the system shall show it after the current one ends.
- WHEN an import ends with at least one file added, the system shall request a scan.
- IF a non-storage copy error occurs, THEN the system shall report the file as not added and continue.

## Implementation Notes

- Pure `ImportService` over `FileSystem` (root listing) and a new `ImportStorage` port; `IncomingFilesSource` port delivers pending and live files. Copies run one file at a time: `copyIn` to a hidden `.sangeet-import-*.part` temp, then `moveInto` (atomic replace only for Replace). Failure removes the temp; a Replace failure leaves the original.
- Skipped count includes unsupported files and duplicates the listener skipped. Non-storage copy failures are counted and reported ("1 file couldn't be copied") and do not stop the batch; storage full stops the batch and shows an error sheet.
- A duplicate with no recorded choice is skipped. An existing folder with the same name forces Keep both. Two same-named files in one batch count as duplicates.
- Native: new `IncomingFilesModule.{swift,m}` (added to the Xcode project by hand) with `IncomingFilesStore` keeping the original `URL`s; `SceneDelegate` queues `connectionOptions.urlContexts` (cold start) and `openURLContexts`. JS drains queued files with `takePending` and gets later ones as the `incomingFiles` event. Copy uses 1 MB chunks on a background queue; ENOSPC maps to `StorageFull`. `release` deletes iOS's `Documents/Inbox` copy.
- Info.plist declares `public.audio`, `public.mp3`, `public.mpeg-4-audio`, `com.apple.m4a-audio`, `org.xiph.flac` as Viewer/Alternate; `public.audio` lets an .ogg arrive so the sheet can mark it.
- UI: `ImportSheet` (Modal, `accessibilityViewIsModal`, focus set on the title each step, fixed footer, scrolling list, buttons at 48pt) and `ImportToast` (announced to VoiceOver, 4 s). `useImport` queues batches that arrive while a sheet is open and requests a scan after songs are added. `AppServices.importer` and `incoming` are optional so other screen tests stay unchanged.
- No new dependency, no networking (INV-1 test extended). Scan untouched.
- Risks, not verifiable here: an Inbox file may appear as a library song between arrival and the answer, because the scan sees `Documents/Inbox`; it is deleted on release. Security-scoped access on recreated vs. original URLs, FLAC/OGG delivery through the document types, VoiceOver focus and the 100-file feel are device checks. Cold-start URL delivery was not run on a device.
- Results: tsc, lint clean; jest 18 suites, 134 tests pass; Simulator build succeeded.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 11 findings patched, 5 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | A later "all" tick overrode earlier per-file answers (REQ-35); per-file now wins and the label counts unanswered duplicates. |
| medium | patch | Received files were released (deleted) when never copied or failed; now only added, skipped and unsupported files are released and the result says how many weren't added. |
| medium | patch | Inbox release could delete a user's `Music/Inbox/` file; now exact `Documents/Inbox/<file>` only. |
| medium | patch | Top-level `Documents/Inbox` was scanned as library songs; scan now skips it. |
| medium | patch | Dot-file names were copied and counted as added but hidden by the scan; now unsupported. |
| medium | patch | Replace could overwrite a file added earlier in the same batch; now Keep both. |
| low | patch | Orphan `.part` temp files swept at launch; copyIn closes handles before resolving; refused security-scoped access rejects; duplicate sheet scrolls at large text; contract hints added. |
| low | deferred | Failed or unreached files stay in `Documents/Inbox` and are never retried. |
| low | deferred | Storage-full and error wording is not in EXPERIENCE.md, and says "iPhone". |
| low | rejected | Double tap on Add (React flushes discrete events); event loss when JS unsubscribes mid-delivery (needs a remount); scan after a thrown run (run only throws before any copy). |

## Design Notes

A duplicate is a case-insensitive (Unicode-folded) name match against the Documents root and earlier files of the same batch. Keep both tries "Name 2.ext", "Name 3.ext" until free. Temp names start with a dot, so the scan ignores them.

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- On a device: the Verify scenario of the story, plus 100 files and VoiceOver.

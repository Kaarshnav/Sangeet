---
id: 1
type: story
title: "Listener copies songs in and sees them appear"
parent: epic-library-scan-first-run
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, E02-REQ-11, E02-REQ-12, E02-REQ-13, E02-REQ-14, E02-REQ-15, E02-REQ-16, E02-REQ-17, E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21, E02-REQ-22, E02-REQ-23, E02-REQ-24, E02-REQ-25, E02-REQ-26, E02-REQ-27, E02-REQ-28]
okrs: [OKR-1]
invariants: [INV-1, INV-2, INV-4, INV-5, INV-6, INV-9]
context: [_bmad-output/ux/empty-state/EXPERIENCE.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [epic-foundation-spikes]
refined: true
hitl: true
risk: high
---

# Listener copies songs in and sees them appear

## Description

A new listener sees how to add music, copies files into the Sangeet folder and watches them appear, and the library stays correct when files are changed, removed or renamed. A person copies real files from a Mac on a real iPhone.

## Requirements

- **E02-REQ-01 — Scan triggers:** WHEN Sangeet launches or returns to the foreground, it shall scan Documents and its subfolders for songs.
- **E02-REQ-02 — Supported formats:** Sangeet shall add only MP3, M4A and FLAC files to the library.
- **E02-REQ-03 — Cached first:** WHILE a scan runs, Sangeet shall show cached songs at once and keep the screen responsive.
- **E02-REQ-04 — One scan at a time:** WHEN a scan is requested during a scan, Sangeet shall run one further scan after the current one.
- **E02-REQ-05 — Hidden files:** Sangeet shall ignore hidden files and folders, including names starting with "." or "._".
- **E02-REQ-06 — Folder loops:** IF folders link back to themselves, THEN Sangeet shall scan each folder once.
- **E02-REQ-07 — Partial files:** IF a file's size is still changing or its tags cannot be read, THEN Sangeet shall skip it and retry on the next scan.
- **E02-REQ-08 — Changed file:** IF a known file's size or modified date changed, THEN Sangeet shall read its tags again.
- **E02-REQ-09 — Same tags:** Sangeet shall list two files with identical tags as two songs.
- **E02-REQ-10 — Scan progress:** WHEN a scan takes longer than 1 second, Sangeet shall show scan progress.
- **E02-REQ-11 — Tags read:** Sangeet shall read title, artist, album, album artist, track number, disc number and embedded art from each file.
- **E02-REQ-12 — Track number form:** IF a track number reads "3/12", THEN Sangeet shall store 3 as the track number.
- **E02-REQ-13 — Missing tags:** IF a tag is missing, THEN Sangeet shall use the file name, "Unknown artist" or "Unknown album" for that field only.
- **E02-REQ-14 — Damaged files:** IF a file is damaged, THEN Sangeet shall skip it during the scan without crashing.
- **E02-REQ-15 — Files not downloaded:** IF a file is not yet downloaded from iCloud, THEN Sangeet shall treat it as unavailable and not wait for it.
- **E02-REQ-16 — Deleted files:** WHEN a file is gone at the next scan, Sangeet shall remove its song from the library, favourites and recents.
- **E02-REQ-17 — Renamed files:** WHEN a file is renamed or moved, Sangeet shall treat it as one deleted song and one new song.
- **E02-REQ-18 — Returning files:** IF a deleted file returns at the same path, THEN its song shall be playable again.
- **E02-REQ-19 — Empty state:** WHILE the library has no songs and no scan runs, Sangeet shall show the empty-state screen without the dock.
- **E02-REQ-20 — Empty-state content:** The empty state shall show the headline, promise, AirDrop and Mac ways, the Sangeet folder step and the format line from its contract.
- **E02-REQ-21 — Scanning screen:** WHILE a scan runs with no songs found, Sangeet shall show "Scanning your music…" and "Songs will appear as they're found."
- **E02-REQ-22 — Only unsupported files:** IF files exist but none is supported, THEN the empty state shall read "No supported music found" and list the unsupported formats.
- **E02-REQ-23 — Open Files button:** WHEN the listener taps Open Files app, Sangeet shall open the Files app.
- **E02-REQ-24 — Files fallback:** IF the Files app cannot be opened, THEN Sangeet shall hide the button and show the fallback note.
- **E02-REQ-25 — First song:** WHEN the first song exists, Sangeet shall replace the empty state with the library.
- **E02-REQ-26 — All music deleted:** IF all songs are deleted, THEN the empty state shall return and the dock card shall disappear.
- **E02-REQ-27 — Empty-state accessibility:** The empty state shall scroll at the largest text size, read the two ways as options 1 and 2 of 2, and hide the mark from VoiceOver.
- **E02-REQ-28 — First-run measure (OKR-1):** WHEN a new listener copies 100 MP3 files into the Sangeet folder and opens Sangeet, it shall list all 100 songs ready to play.

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-2` (relative paths), `INV-4` (unavailable files), `INV-5` (unplayable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: the database schema and tag reader built in the foundation epic, except by migration.
- Out: browse screens (next epic), Settings help text, Open in and AirDrop (story 2).
- Library removal only; playlists show "Unavailable" and playback skips a missing song in their own epics.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01, 02, 03 | Launch and foreground with 50 files, one subfolder, one .ogg | MP3, M4A, FLAC listed; .ogg ignored; cached songs shown at once | Integration test with fake file system; simulator check |
| E02-REQ-04, 10 | Start a scan during a scan; scan over 1 second | One follow-up scan; progress shown | Unit test with fake clock |
| E02-REQ-05, 06 | `.DS_Store`, `._song.mp3`, a symlink loop | Ignored; each folder once | Unit test with fixtures |
| E02-REQ-07, 08, 09 | File still growing; replaced file; two files with equal tags | Skipped then retried; tags re-read; two songs | Unit test |
| E02-REQ-11, 12, 13 | Tagged file, "3/12" track, file with only a title | Fields read; track 3; per-field fallbacks | Unit test with tag fixtures |
| E02-REQ-14, 15 | Zero-byte file; undownloaded iCloud file | Skipped, no crash; unavailable, no hang | Unit test; device check |
| E02-REQ-16, 17, 18 | Delete, rename, restore a file; rescan | Song removed; one removed and one added; playable again | Integration test |
| E02-REQ-19, 20, 22 | Empty folder; only .ogg files | Empty state with contract copy; unsupported-only copy | Component test |
| E02-REQ-21 | Empty folder during a scan | "Scanning your music…" not the empty state | Component test |
| E02-REQ-23, 24 | Tap Open Files app; Files refuses | Files opens; button hidden with fallback note | Device check; component test |
| E02-REQ-25, 26 | Add first song; delete all | Library replaces empty state; empty state returns, dock card gone | Integration test |
| E02-REQ-27 | Largest text size; VoiceOver | Scrolls; options 1 and 2 of 2; mark hidden | Manual check |
| E02-REQ-28 (OKR-1) | 100 MP3 files copied from a Mac | All 100 listed | Device check (hitl)

Verify: Copy 100 MP3 files and a subfolder into On My iPhone > Sangeet from a Mac, open Sangeet and watch them appear; delete five, rename one, reopen, and see the library match, then delete everything and see the empty state return.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/epic-library-scan-first-run.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/empty-state/EXPERIENCE.md#layout
- design — _bmad-output/ux/empty-state/EXPERIENCE.md#content
- design — _bmad-output/ux/empty-state/EXPERIENCE.md#states
- design — _bmad-output/ux/empty-state/EXPERIENCE.md#a11y
- design — _bmad-output/ux/empty-state/mockups/empty-state.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section E1
- spike — docs/spike-s0-4-tags-scan.md

## Notes

- Assumption: iCloud files not yet downloaded count as unavailable.
- Check beyond criteria (risk high): run the scan on 1,000 mixed files and record time and memory in the plan; deferred-work.md lists a TagLib crash risk on malformed files that this story must close or isolate (INV-5).
- Needs the tag-reading result from spike 1.2.

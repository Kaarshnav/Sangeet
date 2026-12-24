---
tracker_id: ""
type: epic
title: "Library scan and first run"
parent: "initiative-sangeet-v1"
covers: ["CAP-2"]
okrs: ["OKR-1"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-5", "INV-6", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/ux/empty-state/EXPERIENCE.md", "_bmad-output/ux/pickers-and-import/EXPERIENCE.md"]
after: ["epic-foundation-spikes"]
refined: true
risk: medium
---

# Library scan and first run

## Description

A new listener sees how to add music, and files copied into the Sangeet folder or sent by Open in or AirDrop appear in the library. Source stories: E1 (S1.1-S1.5), UX empty-state and pickers-and-import (import sheet).

## Outcome

A new listener sees how to add music, and files copied into the Sangeet folder or sent by Open in or AirDrop appear in the library.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

Scan, tags and empty state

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

Open in and AirDrop

- **E02-REQ-29 — Import sheet:** WHEN files arrive by Open in or AirDrop, Sangeet shall show a sheet "Add N songs to Sangeet?" listing the files.
- **E02-REQ-30 — Copy in:** WHEN the listener taps Add, Sangeet shall copy the files into Documents, add them to the library and show "Added N songs".
- **E02-REQ-31 — Cancel import:** WHEN the listener taps Cancel, Sangeet shall copy nothing.
- **E02-REQ-32 — Duplicate names:** IF a file name already exists, THEN the sheet shall offer Keep both, Replace and Skip.
- **E02-REQ-33 — Keep both:** WHEN the listener picks Keep both, Sangeet shall add the file with a number suffix, such as "Song one 2.mp3".
- **E02-REQ-34 — Replace:** WHEN the listener picks Replace, Sangeet shall overwrite the file and keep playlists and favourites working.
- **E02-REQ-35 — Apply to all:** WHEN the listener ticks "Do this for all N duplicates", Sangeet shall apply the choice to every duplicate.
- **E02-REQ-36 — No silent overwrite:** Sangeet shall not overwrite an existing file without the listener's choice.
- **E02-REQ-37 — Unsupported in batch:** IF a batch holds an unsupported file, THEN the sheet shall mark it "Not supported. Sangeet plays MP3, M4A and FLAC." and Sangeet shall not copy it.
- **E02-REQ-38 — Skipped count:** WHEN a batch had unsupported files, the result shall read "Added 2 songs. 1 skipped".
- **E02-REQ-39 — All unsupported:** IF no file in a batch is supported, THEN the sheet shall read "None of these files can be added." with an OK button.
- **E02-REQ-40 — Large batches:** WHEN 100 files arrive at once, Sangeet shall copy them with visible progress and without freezing.
- **E02-REQ-41 — Storage full:** IF storage runs out during a copy, THEN Sangeet shall show an error and delete the partial file.
- **E02-REQ-42 — Cold start import:** WHEN Open in starts Sangeet, Sangeet shall import the files and then show the library, not the player.
- **E02-REQ-43 — Protected locations:** WHEN a file sits in a protected location, Sangeet shall start and stop security-scoped access around the copy.
- **E02-REQ-44 — Import accessibility:** The import sheet shall keep VoiceOver focus inside it, grow with Dynamic Type and keep 44pt buttons.
- **E02-REQ-45 — Never deletes music:** Sangeet shall not delete or overwrite any file in the Sangeet folder, except a partial copy it made or a file the listener chose to Replace.
- **E02-REQ-46 — Safe defaults:** The duplicate sheet shall preselect Keep both and leave "Do this for all N duplicates" unticked.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Copy songs in, see them appear, empty state, removed and renamed files | E02-REQ-01 to E02-REQ-28 | INV-1, INV-2, INV-4, INV-5, INV-6, INV-9 | OKR-1 |
| **S2** | Receive songs by Open in and AirDrop | E02-REQ-29 to E02-REQ-46 | INV-1, INV-2, INV-6, INV-9 | — |

## Done when

- Copied files appear on launch and on return to foreground without blocking the UI.
- Removed, renamed and damaged files behave as decided (D1, D2) with no crash.
- The empty state shows until the first track exists.
- Open in and AirDrop copy the file in with duplicate and unsupported-file handling.

## Boundaries

- Non-goal: browse screens (next epic).
- Non-goal: Settings help text, owned by the Settings epic.

- Touch point: removing a song from playlists as "Unavailable" and from favourites and recents — owner: epic-playlists.
- Touch point: skipping a deleted song during playback — owner: epic-play-music.
- Touch point: the Settings Rescan and Open Sangeet folder actions reuse this epic's scan and Files button — owner: epic-settings-about.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- ux — _bmad-output/ux/empty-state/EXPERIENCE.md
- ux — _bmad-output/ux/pickers-and-import/EXPERIENCE.md#import
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
- Decision (2026-12-24): when the playing song's file is deleted, the playback epic skips to the next song; this epic only removes the song at the next scan.
- Assumption: iCloud files not yet downloaded count as unavailable and are never waited on (edge-case file marks this [Verify]).
- Assumption: Keep both is the default choice in the duplicate sheet (UX contract).
- Assumption: OKR-1 (a new user copies 100 MP3s and plays one within 2 minutes) is measured by the first-run test in the release epic; E02-REQ-28 only makes sure the songs appear.
- Open question: whether iOS opens Files at the Sangeet folder is verified in the build; the fallback note covers failure (owner: builder, device check).
- Decision (2026-12-24): user does not want music files deleted by default. Sangeet never deletes or overwrites files in the Sangeet folder on its own; Replace stays an explicit, non-default choice (E02-REQ-45, E02-REQ-46). Rescan only removes library rows, never files.

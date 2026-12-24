---
id: 2
type: story
title: "Listener receives songs by Open in and AirDrop"
parent: epic-library-scan-first-run
covers: [E02-REQ-29, E02-REQ-30, E02-REQ-31, E02-REQ-32, E02-REQ-33, E02-REQ-34, E02-REQ-35, E02-REQ-36, E02-REQ-37, E02-REQ-38, E02-REQ-39, E02-REQ-40, E02-REQ-41, E02-REQ-42, E02-REQ-43, E02-REQ-44, E02-REQ-45, E02-REQ-46]
okrs: []
invariants: [INV-1, INV-2, INV-6, INV-9]
context: [_bmad-output/ux/pickers-and-import/EXPERIENCE.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [1]
refined: true
hitl: true
risk: medium
---

# Listener receives songs by Open in and AirDrop

## Description

A listener sends songs to Sangeet from another app or by AirDrop, answers an import sheet about duplicates and unsupported files, and sees the songs in the library. A person sends real files by AirDrop on a device.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-2` (relative paths), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: the scan from story 1; imported files are picked up as normal library files.
- Out: playlist and favourite sheets from the same contract file (playlists epic).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-29, 30, 31 | Open in with 3 supported files | Sheet "Add 3 songs to Sangeet?"; Add copies and toasts; Cancel copies nothing | Component test, device check |
| E02-REQ-32, 33, 34, 35, 36 | Duplicate name; each of Keep both, Replace, Skip; tick all | Suffix "2"; overwrite with links intact; skipped; applies to all; never silent | Unit test of import service |
| E02-REQ-37, 38, 39 | Batch with one .ogg; batch of only .ogg | Marked not supported, not copied, "Added 2 songs. 1 skipped"; OK-only sheet | Component test |
| E02-REQ-40 | 100 files at once | Progress shown, UI responsive | Device check |
| E02-REQ-41 | Fill storage mid-copy | Error shown, partial file removed | Unit test with failing fake |
| E02-REQ-42 | Cold start via Open in | Library shown after import | Device check |
| E02-REQ-43 | File in a protected location | Copied; access stopped after | Device check |
| E02-REQ-44 | VoiceOver, large text | Focus stays in sheet; buttons 44pt | Manual check
| E02-REQ-45, 46 | Open the duplicate sheet; run Rescan with a file deleted in Files; storage-full copy | Keep both preselected, tick-all off; no file deleted by Sangeet; only the partial copy removed | Component test, unit test |

Verify: AirDrop three songs and one .ogg to a device with Sangeet closed, answer the sheet, then AirDrop a song with an existing name and choose Keep both; the library shows the new songs and the duplicate gets a number suffix.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/epic-library-scan-first-run.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/pickers-and-import/EXPERIENCE.md#import
- design — _bmad-output/ux/pickers-and-import/mockups/pickers-and-import.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section S1.5

## Notes

- Decision: Keep both is the recommended default (UX contract).
- Open question: security-scoped access behaviour is verified on device.
- Decision (2026-12-24): user does not want music files deleted by default. Sangeet never deletes or overwrites files in the Sangeet folder on its own; Replace stays an explicit, non-default choice (E02-REQ-45, E02-REQ-46). Rescan only removes library rows, never files.

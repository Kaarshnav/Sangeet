---
id: 3
type: story
title: "Listener browses Folders and searches"
parent: epic-browse-find-music
covers: [E03-REQ-39, E03-REQ-40, E03-REQ-41, E03-REQ-42, E03-REQ-43, E03-REQ-44, E03-REQ-45, E03-REQ-46]
invariants: [INV-4, INV-6, INV-9]
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
after: [1, 2]
refined: true
hitl: false
risk: low
---

# Listener browses Folders and searches

## Description

A listener walks the Documents folder tree and finds songs, albums and artists with live search.

## Requirements

- **E03-REQ-39 — Folders:** The Folders segment shall show folders with song counts and open each to its subfolders and songs, with back navigation.
- **E03-REQ-40 — Folder queue:** WHEN the listener taps a song in a folder, Sangeet shall queue that folder's songs, then its subfolders' songs.
- **E03-REQ-41 — Folder removed:** IF the open folder is removed, THEN Sangeet shall return to the nearest existing parent without crashing.
- **E03-REQ-42 — Search field:** The Search tab shall show a field with the hint "Search your songs, albums and artists."
- **E03-REQ-43 — Live filter:** WHEN the listener types, Search shall list matching songs, albums and artists in one list within 300 ms of the last keystroke.
- **E03-REQ-44 — Loose matching:** Search shall ignore letter case and accents and shall match text in any script.
- **E03-REQ-45 — No results:** IF nothing matches, THEN Search shall show "No results" and "Try a different song, album or artist."
- **E03-REQ-46 — Result taps:** WHEN the listener taps a song result, Sangeet shall replace the queue with the result list; WHEN they tap an album or artist, Sangeet shall open its page.

## Invariants & Boundaries

- Binding invariants: `INV-4` (unavailable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: Songs, Albums and Artists screens from stories 1 and 2.
- Out: results grouped by type, sorting, Genres.
- Unavailable songs stay out of folder counts and are skipped when queued.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-39 | Tree with a deep subfolder, an empty folder and a 2,000-file folder | Counts per folder; open, back works; large folder lists without freezing | Component test, simulator |
| E03-REQ-40 | Tap a song in a folder with two subfolders | Queue holds folder songs then subfolder songs | Unit test of queue action |
| E03-REQ-41 | Remove the open folder in Files, then rescan | Lands on the parent folder, no crash | Simulator check |
| E03-REQ-42 | Open Search with empty field | Hint text shown | Component test |
| E03-REQ-43 | Type quickly "bea" | One result update after the last keystroke, no lag | Unit test with fake timers |
| E03-REQ-44 | "cafe" with title "Café"; a Hindi query | Both match | Unit test |
| E03-REQ-45 | "zzzz" | "No results" and hint line | Component test |
| E03-REQ-46 | Tap song, album and artist results | Queue replaced with result list; album and artist pages open | Navigation and queue test |

Verify: Tap a song two folders deep and check the queue contents, then search "cafe" and see "Café" listed; search "zzzz" and see the no-results message.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/epic-browse-find-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/library/EXPERIENCE.md#library
- design — _bmad-output/ux/library/EXPERIENCE.md#states
- design — _bmad-output/ux/library/mockups/library.html

## Notes

- Decision (2026-12-24): folder taps queue the folder and its subfolders; search taps queue the result list.
- Assumption: folder queue order is the folder's own songs by title, then each subfolder by name.
- Open question: empty folders have no designed copy; the builder shows an empty list (owner: Sally, low stakes).

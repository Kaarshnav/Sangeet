---
id: 1
type: story
title: "Listener browses Songs in the app shell"
parent: epic-browse-find-music
covers: [E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12, E03-REQ-13, E03-REQ-14, E03-REQ-15, E03-REQ-16, E03-REQ-17, E03-REQ-18, E03-REQ-19, E03-REQ-20, E03-REQ-21, E03-REQ-22, E03-REQ-23, E03-REQ-24, E03-REQ-53, E03-REQ-54]
invariants: [INV-1, INV-4, INV-6, INV-7, INV-8, INV-9]
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [epic-library-scan-first-run]
refined: true
hitl: true
risk: medium
---

# Listener browses Songs in the app shell

## Description

A listener opens Sangeet into the dock, top bar and Light, Dark or System theme shell and browses a fast Songs list, tapping a song to replace the queue. A person checks scroll speed and rotation on a real iPhone 12-class device.

## Requirements

- **E03-REQ-01 — Dock tabs:** The dock shall show Home, Library, Playlists and Search, with the active tab as a filled saffron pill.
- **E03-REQ-02 — Now-playing card:** WHILE a song is loaded, the dock shall show the now-playing card above the tabs.
- **E03-REQ-03 — No song loaded:** WHILE no song is loaded, the dock shall show the tabs only.
- **E03-REQ-04 — Top bar left:** Home shall show the Sangeet mark and name; other main screens shall show a Home button and their title.
- **E03-REQ-05 — Top bar right:** Every main screen shall show a Settings gear and a ⋯ menu and shall hide the equalizer icon.
- **E03-REQ-06 — Library segments:** The Library tab shall show Songs, Albums, Artists and Folders as a segmented control.
- **E03-REQ-07 — Tab memory:** WHEN the listener returns to a tab, the tab shall show its previous scroll position.
- **E03-REQ-08 — Theme choice:** Sangeet shall support Light, Dark and System themes with System as the default.
- **E03-REQ-09 — Theme applies at once:** WHEN the theme changes, every visible screen shall restyle immediately.
- **E03-REQ-10 — Theme persists:** WHEN Sangeet relaunches, it shall apply the last chosen theme.
- **E03-REQ-11 — Orientation:** Every browse screen shall work in portrait and landscape with wider rows and a compact bottom dock in landscape.
- **E03-REQ-12 — Rotation keeps state:** WHEN the device rotates, a browse screen shall keep its scroll position.
- **E03-REQ-13 — Songs list:** The Songs segment shall list available songs with cover, title, artist and duration.
- **E03-REQ-14 — Title order:** The Songs segment shall order titles by device-locale rules, accent-aware, with no "The" rule.
- **E03-REQ-15 — Count and buttons:** The Songs segment shall show the song count with Play all and Shuffle.
- **E03-REQ-16 — Large list:** WHEN the library holds 1,000 songs, the list shall average at least 55 frames per second in a fling.
- **E03-REQ-17 — Tap replaces queue:** WHEN the listener taps a song, Sangeet shall replace the queue with the visible list and make that song current.
- **E03-REQ-18 — Tap current song:** WHEN the listener taps the playing song, Sangeet shall keep it playing without restarting.
- **E03-REQ-19 — Current marking:** The current row shall show pulse bars and a saffron title, and the bars shall stop when paused.
- **E03-REQ-20 — Unavailable rows:** IF a song file is missing, THEN its row shall be greyed with a red "Unavailable" label and counts shall exclude it.
- **E03-REQ-21 — Late artwork:** WHILE a cover loads or is missing, its row shall show a placeholder without moving other rows.
- **E03-REQ-22 — Missing tags:** IF a tag is missing, THEN the row shall show the file name, "Unknown artist" or "Unknown album".
- **E03-REQ-23 — Missing duration:** IF a song has no or zero duration, THEN its row shall show "--:--".
- **E03-REQ-24 — Scanning banner:** WHILE a scan runs, the content shall show the scanning banner and keep cached songs visible.
- **E03-REQ-53 — Row labels:** Each song row shall read to VoiceOver as one element, with "now playing" added for the current song.
- **E03-REQ-54 — Dynamic Type:** At the largest Dynamic Type size, rows shall wrap to two lines and no control shall be clipped.

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-4` (unavailable files), `INV-6` (accessibility), `INV-7` (rotation), `INV-8` (no Samsung assets), `INV-9` (UX contract)
- Must not change: scan, tag and database behaviour from the library-scan epic.
- Must not change: audio playback, Now Playing and mini-player controls. This story only replaces the queue and shows state.
- The theme picker control is out; only the theme system and saved choice are in.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01, 02, 03 | Open app with and without a loaded song | Four tabs, active one filled; card present only with a song | Component test, simulator |
| E03-REQ-04, 05, 06 | Visit Home, Library, Playlists, Search | Top bar items per screen; no equalizer icon | Component test |
| E03-REQ-07, 12 | Scroll Songs, switch tab, return, rotate | Scroll position unchanged | Simulator check |
| E03-REQ-08, 09, 10 | Pick each theme, flip system mode under System, relaunch | Restyles at once; last choice applied after relaunch | Unit test of theme store, simulator |
| E03-REQ-11 | Rotate each browse screen | Wider rows, compact dock, nothing under notch | Simulator check |
| E03-REQ-13, 14, 15 | 20 songs with accents and "The" titles | Locale order, "The" under T, count, Play all, Shuffle | Unit test, component test |
| E03-REQ-16 | 1,000-song library, fling | Average at least 55 fps | Device check (hitl) |
| E03-REQ-17, 18 | Tap a song, then tap it again | Queue equals visible list; no restart on second tap | Unit test of queue action |
| E03-REQ-19 | Current song playing, then paused | Bars animate then stop; title saffron | Component test |
| E03-REQ-20 | One missing file | Greyed, red label, counts exclude it, "K unavailable" line | Component test |
| E03-REQ-21, 22, 23 | Late cover, no tags, zero duration | Placeholder, file name and Unknown labels, "--:--" | Component test |
| E03-REQ-24 | Scan in progress | Banner shown, cached songs visible | Simulator check |
| E03-REQ-53, 54 | VoiceOver on; largest text size | One label per row; rows wrap, controls reachable | Manual check on simulator |

Verify: Load 1,000 songs on an iPhone 12-class device, fling the Songs list, rotate, switch the system theme, then tap a song; scrolling stays smooth, the theme restyles at once and the tapped song becomes the first current song of a new queue.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/epic-browse-find-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/library/EXPERIENCE.md#nav
- design — _bmad-output/ux/library/EXPERIENCE.md#topbar
- design — _bmad-output/ux/library/EXPERIENCE.md#dock
- design — _bmad-output/ux/library/EXPERIENCE.md#library
- design — _bmad-output/ux/library/EXPERIENCE.md#states
- design — _bmad-output/ux/library/mockups/library.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md

## Notes

- Assumption: the 55 frames per second target is chosen here; see the epic Notes.
- Check beyond criteria (risk medium): record the 1,000-song scroll measurement in the plan.

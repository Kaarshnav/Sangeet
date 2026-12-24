---
id: 1
type: story
title: "Listener builds and plays playlists"
parent: epic-playlists
covers: [E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-05, E05-REQ-06, E05-REQ-07, E05-REQ-08, E05-REQ-09, E05-REQ-10, E05-REQ-11, E05-REQ-12, E05-REQ-13, E05-REQ-14, E05-REQ-15, E05-REQ-16, E05-REQ-17, E05-REQ-18, E05-REQ-19, E05-REQ-20, E05-REQ-21, E05-REQ-22, E05-REQ-23, E05-REQ-24, E05-REQ-25, E05-REQ-26, E05-REQ-27, E05-REQ-28, E05-REQ-29, E05-REQ-30, E05-REQ-31, E05-REQ-32, E05-REQ-33, E05-REQ-34, E05-REQ-35, E05-REQ-36, E05-REQ-37]
okrs: [OKR-3]
invariants: [INV-2, INV-4, INV-6, INV-9]
context: [_bmad-output/ux/playlist-detail/EXPERIENCE.md, _bmad-output/ux/pickers-and-import/EXPERIENCE.md, _bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: ["epic-play-music"]
refined: true
hitl: false
risk: medium
---

# Listener builds and plays playlists

## Description

A listener creates playlists, adds songs from any song or the Add songs picker, reorders, renames, deletes and plays them, and sees missing songs stay as Unavailable until the file returns or they remove it.

## Requirements

- **E05-REQ-01 — Playlists tab:** The Playlists tab shall list Favourites, Recently played, then the user's playlists by name A to Z, and a New playlist button.
- **E05-REQ-02 — Playlist row:** Each playlist row shall show its cover collage, name and song count, with unavailable songs left out of the count.
- **E05-REQ-03 — Many playlists:** WHEN 500 playlists exist, the Playlists tab shall scroll without stalls.
- **E05-REQ-04 — New playlist sheet:** WHEN the listener chooses New playlist in the tab or its ⋯ menu, Sangeet shall open a sheet with an auto-focused name field, 60 characters at most.
- **E05-REQ-05 — Name rules:** IF the name is empty or only spaces, THEN Create shall stay disabled and the sheet shall read "Name can’t be empty"; duplicate names shall be allowed.
- **E05-REQ-06 — Create result:** WHEN the listener taps Create, Sangeet shall save the playlist with the trimmed name and show the toast "Created “<name>”".
- **E05-REQ-07 — New playlist from a song:** WHEN New playlist is opened from a song, Sangeet shall add that song and show "Created “<name>” with 1 song".
- **E05-REQ-08 — Add to playlist sheet:** WHEN the listener chooses Add to playlist on a song or taps + Playlist on Now Playing, Sangeet shall open a sheet listing New playlist, Favourites and each playlist with its count.
- **E05-REQ-09 — Add result:** WHEN the listener taps a playlist in that sheet, Sangeet shall add the song, close the sheet and show "Added to <name>".
- **E05-REQ-10 — Already added:** IF the song is already in the tapped playlist, THEN Sangeet shall show "Already in this playlist" and change nothing.
- **E05-REQ-11 — Added marker:** The Add to playlist sheet shall mark a playlist that holds the song with "✓ Added".
- **E05-REQ-12 — No unavailable songs:** Sangeet shall not offer an unavailable song in any add flow.
- **E05-REQ-13 — Add all:** WHEN the listener chooses Add all to playlist on an album or artist, Sangeet shall add the songs not yet there and show "Added 8, 2 already in playlist".
- **E05-REQ-14 — Playlist header:** Playlist detail shall show a cover collage of the first four available songs, the name, "N songs · M min", "K unavailable" when any, and Play, Shuffle and + Add songs.
- **E05-REQ-15 — Song rows:** Each playlist row shall show cover, title, artist, duration and ⋯, with pulse bars and a saffron title on the playing song.
- **E05-REQ-16 — Tap a song:** WHEN the listener taps a song, Sangeet shall play the playlist from that song and skip unavailable rows.
- **E05-REQ-17 — Play and Shuffle:** WHEN the listener taps Play or Shuffle, Sangeet shall start the playlist in order or shuffled.
- **E05-REQ-18 — Row menu:** The playlist row menu shall offer Play next, Add to queue, Favourite, Add to another playlist and Remove from this playlist.
- **E05-REQ-19 — Remove here only:** WHEN the listener removes a song, Sangeet shall drop it from that playlist and keep the file; the menu shall read "Removes it here only. The file stays on your iPhone."
- **E05-REQ-20 — Add songs picker:** WHEN the listener taps + Add songs, Sangeet shall open a full-height sheet with search, round checkboxes and Add (N), disabled until a song is picked.
- **E05-REQ-21 — Picker duplicates:** The picker shall grey songs already in the playlist, label them "In playlist" and make them unselectable.
- **E05-REQ-22 — Picker result:** WHEN the listener taps Add (N), Sangeet shall add the songs and show "Added N to <playlist>".
- **E05-REQ-23 — Rename:** WHEN the listener renames a playlist, Sangeet shall apply the name rules of E05-REQ-04 and E05-REQ-05 and save the trimmed name.
- **E05-REQ-24 — Delete:** WHEN the listener confirms "Delete “Road trip”? The songs stay on your iPhone. Only the playlist is deleted.", Sangeet shall delete the playlist and keep playing the current queue.
- **E05-REQ-25 — Edit mode:** WHILE Edit is on, rows shall show a red − and a ≡ drag handle, tapping a row shall do nothing and Done shall exit.
- **E05-REQ-26 — Reorder saved:** WHEN the listener drags a row, Sangeet shall save the new order at once, show "Order saved" and keep it after a force-quit.
- **E05-REQ-27 — Reorder while playing:** WHEN a playlist is reordered while playing, Sangeet shall leave the current queue unchanged until the playlist is restarted.
- **E05-REQ-28 — Empty playlist:** WHILE a playlist is empty, Play and Shuffle shall be disabled, Edit hidden and the screen shall read "No songs yet" and "Add songs from your library to build this playlist."
- **E05-REQ-29 — Unavailable entries:** IF a song's file is missing, THEN the playlist shall keep it greyed with a red "Unavailable" label, skip it in playback and leave it out of counts and duration.
- **E05-REQ-30 — All unavailable:** WHILE every song is unavailable, Play and Shuffle shall be disabled and the screen shall read "None of these files can be found, so Play and Shuffle are off."
- **E05-REQ-31 — Tap an unavailable row:** WHEN the listener taps an unavailable row, Sangeet shall show "File not found. It may have been deleted or renamed." with Remove and OK.
- **E05-REQ-32 — File returns:** WHEN a missing file returns at the same path, Sangeet shall make its playlist entry playable again without a second entry.
- **E05-REQ-33 — Renamed or moved file:** WHEN a file is renamed or moved, Sangeet shall leave its old playlist entry Unavailable and not link it to the new song.
- **E05-REQ-34 — Survives restart and update (OKR-3):** Sangeet shall keep every playlist, its order and its songs across restarts and app updates.
- **E05-REQ-35 — Identity by file:** Sangeet shall treat two files with identical tags as two songs that can both be in one playlist.
- **E05-REQ-36 — Large playlist:** WHEN a playlist holds 5,000 songs, it shall scroll without stalls and accept added songs.
- **E05-REQ-37 — Playlist VoiceOver:** Unavailable rows shall read "Title, unavailable", Remove shall read "Remove title from playlist" and Edit mode shall offer Move up and Move down.

## Invariants & Boundaries

- Binding invariants: `INV-2` (relative paths), `INV-4` (unavailable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: queue behaviour and the Now Playing layout from epic-play-music; the queue is not edited by playlist edits.
- Out: the heart, Favourites and Recently played (story 2); the Settings gear body (Settings epic); sorting.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-01, 02, 03 | Open Playlists with 3 playlists, then 500 | Favourites and Recently played first, playlists A to Z with counts; smooth scroll | Component test; device check for 500 |
| E05-REQ-04, 05, 06, 07 | New playlist from Playlists, from a song; empty and spaces name; duplicate name | Sheet rules, toasts, song added when from a song, duplicate allowed | Component test |
| E05-REQ-08 to 13 | Add to playlist for a new song, a held song, an unavailable song, an album | Toasts, "✓ Added", "Already in this playlist", unavailable not offered, "Added 8, 2 already in playlist" | Component test, unit test of playlist service |
| E05-REQ-14, 15, 16, 17 | Open a playlist with an unavailable song; tap a row; Play; Shuffle | Header, rows, playback from the tapped song, unavailable skipped | Component test, simulator check |
| E05-REQ-18, 19 | Open row menu; Remove from this playlist | Five entries; song gone from playlist, file still in Songs | Component test |
| E05-REQ-20, 21, 22 | Open picker with held songs; pick 3; Add | Held songs greyed "In playlist"; Add (3) enabled; toast "Added 3 to <playlist>" | Component test |
| E05-REQ-23, 24 | Rename; delete while playing it | Trimmed name saved; playlist gone, audio continues | Component test, simulator check |
| E05-REQ-25, 26, 27 | Edit, drag, force-quit, reopen; reorder while playing | Order kept, "Order saved"; queue unchanged | Unit test, simulator check |
| E05-REQ-28, 30, 31 | Empty playlist; all-unavailable playlist; tap unavailable row | Copy and disabled buttons; message with Remove and OK | Component test |
| E05-REQ-29, 32, 33 | Delete a file, rescan, copy it back; rename another | Greyed and skipped, counts exclude it; playable again, one entry; renamed stays Unavailable | Unit test with fake file list; device check |
| E05-REQ-34 | Restart and update-migration run | Playlists, order and songs intact | Unit test with migration fixture; device check |
| E05-REQ-35, 36 | Two identical-tag files; 5,000-song playlist | Both addable; smooth scroll and add | Unit test; device check |
| E05-REQ-37 | VoiceOver on rows and Edit | Labels and Move up and Move down read | Manual check |

Verify: Create "Road trip" from a song, add an album and 3 picked songs, reorder, delete one file in Files and rescan, force-quit and reopen; the playlist keeps its order, the missing song shows Unavailable and Play skips it.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-playlists/epic-playlists.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/playlist-detail/EXPERIENCE.md#layout
- design — _bmad-output/ux/playlist-detail/EXPERIENCE.md#interactions
- design — _bmad-output/ux/playlist-detail/EXPERIENCE.md#states
- design — _bmad-output/ux/pickers-and-import/EXPERIENCE.md#add-to-playlist
- design — _bmad-output/ux/pickers-and-import/EXPERIENCE.md#new-playlist
- design — _bmad-output/ux/pickers-and-import/EXPERIENCE.md#add-songs
- design — _bmad-output/ux/library/EXPERIENCE.md#nav
- design — _bmad-output/ux/playlist-detail/mockups/playlist-detail.html
- design — _bmad-output/ux/pickers-and-import/mockups/pickers-and-import.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-5, AD-6)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S5.1 to S5.5

## Notes

- Decision (2026-12-24): playlists list by name A to Z; duplicate names allowed; name at most 60 characters.
- Check beyond criteria (risk medium): delete a file that sits in two playlists and the queue, then check every list shows it Unavailable and playback skips it.

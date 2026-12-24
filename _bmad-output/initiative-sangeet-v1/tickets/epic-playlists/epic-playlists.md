---
tracker_id: ""
type: epic
title: "Playlists, favourites and recents"
parent: "initiative-sangeet-v1"
covers: ["CAP-5", "CAP-6"]
okrs: ["OKR-3"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-6", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/ux/playlist-detail/EXPERIENCE.md", "_bmad-output/ux/pickers-and-import/EXPERIENCE.md", "_bmad-output/ux/favourites-recents-settings/EXPERIENCE.md"]
after: ["epic-play-music"]
refined: true
risk: medium
---

# Playlists, favourites and recents

## Description

A listener creates and manages playlists, adds songs from any song or from an Add songs picker, hearts songs, and sees Favourites and the last 100 played songs; all of it survives restarts and file changes. Source stories: E5 (S5.1-S5.5) and E6 (S6.1-S6.3), UX playlist-detail, pickers-and-import and favourites-recents-settings. Merged from the former favourites and recents epic (see Notes).

## Outcome

A listener creates and manages playlists, adds songs from any song or from an Add songs picker, hearts songs, and sees Favourites and the last 100 played songs; all of it survives restarts and file changes.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

Playlists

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

Favourites and recently played

- **E05-REQ-38 — Heart controls:** Now Playing shall show a heart and every song ⋯ menu shall offer Favourite, each toggling that song's favourite state.
- **E05-REQ-39 — Heart state shared:** WHEN a song's favourite state changes, every open screen shall show the new state at once.
- **E05-REQ-40 — Unavailable not favourited:** IF a song is unavailable, THEN Sangeet shall disable its heart and not add it to Favourites.
- **E05-REQ-41 — Double tap:** WHEN the listener taps the heart twice quickly, Sangeet shall toggle the favourite once.
- **E05-REQ-42 — Heart VoiceOver:** The heart shall read "Favourite, on" or "Favourite, off".
- **E05-REQ-43 — Favourites screen:** Favourites shall open from the Playlists tab and show a red-gradient heart cover, "N songs" and Play and Shuffle buttons.
- **E05-REQ-44 — Newest first:** Favourites shall list songs newest favourited first, with no Edit or reorder.
- **E05-REQ-45 — Favourites counts:** Favourites shall leave unavailable songs out of "N songs" and show "K unavailable" separately.
- **E05-REQ-46 — Favourites menus:** The Favourites top ⋯ menu shall offer Play next, Add all to queue and Add all to playlist, and each row ⋯ shall offer Play next, Add to queue, Add to playlist and Remove from Favourites.
- **E05-REQ-47 — Unavailable favourites:** WHILE a favourite's file is missing and not yet rescanned, Favourites shall show it greyed as Unavailable with the tap message and Remove of E05-REQ-31.
- **E05-REQ-48 — No favourites:** WHILE there are no favourites, the screen shall read "No favourites yet" and "Tap the ♡ on any song to keep it here."
- **E05-REQ-49 — Favourites persist (OKR-3):** Sangeet shall keep every favourite across restarts and app updates.
- **E05-REQ-50 — Counts as recent:** WHEN a song has played for 5 seconds, Sangeet shall put it at the top of Recently played.
- **E05-REQ-51 — Real play time:** Sangeet shall count only time spent playing, so paused time and a seek shall not count, and at any speed 5 seconds of playing time shall count.
- **E05-REQ-52 — Short songs:** WHEN a song shorter than 5 seconds finishes, Sangeet shall count it as played.
- **E05-REQ-53 — No duplicates:** WHEN a song in Recently played plays again, Sangeet shall move it to the top once, including each loop of repeat one.
- **E05-REQ-54 — Cap of 100:** Recently played shall hold at most 100 songs and drop the oldest first.
- **E05-REQ-55 — Killed early:** IF the app is killed before 5 seconds of play, THEN Sangeet shall add nothing to Recently played.
- **E05-REQ-56 — Recents screen:** Recently played shall open from the Playlists tab, list songs newest first and end with "Newest first. Keeps your last 100 songs."
- **E05-REQ-57 — Recents menus:** Each Recently played row ⋯ shall offer Play next, Add to queue, Add to playlist and Remove from history.
- **E05-REQ-58 — Clear history:** WHEN the listener confirms Clear history with "This only clears the list. Your songs, playlists and favourites are not affected.", Sangeet shall empty Recently played only.
- **E05-REQ-59 — Unavailable songs leave history:** IF a song becomes unavailable, THEN Recently played shall not list it.
- **E05-REQ-60 — Nothing played:** WHILE nothing has been played, the screen shall read "Nothing played yet" and "Songs you play will show up here."
- **E05-REQ-61 — Recents persist (OKR-3):** Sangeet shall keep Recently played across restarts and app updates.
- **E05-REQ-62 — Feeds Home:** Home shall fill its Recently played carousel from this list and its Favourites chip shall open the Favourites screen.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Playlists tab, create, add, picker, rename, delete, reorder, play, Unavailable entries | E05-REQ-01 to E05-REQ-37 | INV-2, INV-4, INV-6, INV-9 | OKR-3 |
| **S2** | Heart, Favourites screen, Recently played | E05-REQ-38 to E05-REQ-62 | INV-2, INV-4, INV-6, INV-9 | OKR-3 |

## Done when

- Create, rename, delete, reorder and play or shuffle a playlist work and persist across restart and update.
- A duplicate add is blocked with Already in this playlist; bulk adds report how many were added.
- Missing files stay as Unavailable and become playable again if the file returns.
- The heart shows the same state everywhere and Favourites lists play and shuffle.
- A song counts as recent after 5 seconds of play, newest first, no duplicates, capped at 100, with Clear history.
- Playlists, favourites and recents survive a force-quit and an app update on a real iPhone (OKR-3).

## Boundaries

- Non-goal: smart or shared playlists.
- Non-goal: carrying links across renamed or moved files (D2).
- Non-goal: play counts or statistics.
- Non-goal: sorting options for playlists (v2); manual order only.

- Touch point: the song ⋯ menus, Now Playing heart and + Playlist slots, and Home carousel and chip are built by earlier epics; this epic wires their favourite, playlist and recents actions.
- Touch point: removing missing songs from favourites and recents at scan time — owner: epic-library-scan-first-run (E02-REQ-16).
- Touch point: the Settings gear in the top bar of playlist screens — owner: epic-settings-about.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- ux — _bmad-output/ux/playlist-detail/EXPERIENCE.md
- ux — _bmad-output/ux/pickers-and-import/EXPERIENCE.md
- ux — _bmad-output/ux/favourites-recents-settings/EXPERIENCE.md
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-5, AD-6)

## Notes

- Decision (2026-12-24): epic-favourites-recents merged into this epic; both share the list layout, song menus and sheets. CAP-5 and CAP-6 both belong here.
- Decision (2026-12-24): the Playlists tab lists Favourites, Recently played, then playlists by name A to Z (user delegated the call).
- Decision (2026-12-24): recently played counts real playing time; paused time and seeks do not count; repeat-one counts once (user delegated the call).
- Decision (2026-12-24): the 5-second threshold, the cap of 100 and the minimum are kept in the shared constants module (spine rule).
- Source conflict: E02-REQ-16 removes a deleted song from favourites at the next scan, while the Favourites contract shows unavailable favourites as greyed rows. Both kept: the grey row shows only between the file going missing and the next scan (E05-REQ-47).
- Assumption: Favourite on a playlist row ⋯ and queue row ⋯ uses the same toggle as Now Playing.
- Assumption: Favourites "Add all to playlist" reuses the message "Added 8, 2 already in playlist"; no separate copy is designed.

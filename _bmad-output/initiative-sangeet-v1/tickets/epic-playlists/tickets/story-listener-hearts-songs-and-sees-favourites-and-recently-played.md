---
id: 2
type: story
title: "Listener hearts songs and sees Favourites and Recently played"
parent: epic-playlists
covers: [E05-REQ-38, E05-REQ-39, E05-REQ-40, E05-REQ-41, E05-REQ-42, E05-REQ-43, E05-REQ-44, E05-REQ-45, E05-REQ-46, E05-REQ-47, E05-REQ-48, E05-REQ-49, E05-REQ-50, E05-REQ-51, E05-REQ-52, E05-REQ-53, E05-REQ-54, E05-REQ-55, E05-REQ-56, E05-REQ-57, E05-REQ-58, E05-REQ-59, E05-REQ-60, E05-REQ-61, E05-REQ-62]
okrs: [OKR-3]
invariants: [INV-2, INV-4, INV-6, INV-9]
context: [_bmad-output/ux/favourites-recents-settings/EXPERIENCE.md, _bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [1]
refined: true
hitl: false
risk: low
---

# Listener hearts songs and sees Favourites and Recently played

## Description

A listener hearts a song anywhere and finds it in Favourites, and sees the last 100 songs they played, newest first, with a way to clear the list.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-2` (relative paths), `INV-4` (unavailable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: playlist behaviour from story 1; playback and the queue from epic-play-music.
- Out: play counts and statistics; sorting; Favourites reorder.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-38, 39, 41 | Tap heart on Now Playing, in a song menu, double-tap | Same state on every open screen; one toggle | Component test |
| E05-REQ-40, 42 | Unavailable song; VoiceOver on heart | Heart disabled, not added; "Favourite, on" read | Component test, manual check |
| E05-REQ-43, 44, 45 | Open Favourites with 3 songs, 1 unavailable | Heart cover, "2 songs", "1 unavailable", newest first | Component test |
| E05-REQ-46, 47, 48 | Open menus; unavailable row; zero favourites | Menu entries; greyed row with message and Remove; empty copy | Component test |
| E05-REQ-49, 61 | Force-quit and update-migration run | Favourites and recents intact | Unit test with migration fixture; device check |
| E05-REQ-50, 51, 52 | Play 4 s then skip; pause mid-count; seek; 3-second song to the end | Not counted; paused time ignored; seek not counted; counted at the end | Unit test with fake clock |
| E05-REQ-53, 54, 55 | Replay a song; repeat one loops; play 101 songs; kill at 3 s | One entry at top; one move; 100 kept; nothing added | Unit test with fake clock |
| E05-REQ-56, 57, 58, 60 | Open Recently played; row menu; Clear history; empty | Newest first and footer; four entries; confirm text, list empty, favourites and playlists intact; empty copy | Component test |
| E05-REQ-59 | Delete a recent song's file | Song no longer listed | Unit test |
| E05-REQ-62 | Play songs, open Home; tap Favourites chip | Carousel shows recents; Favourites opens | Component test |

Verify: Play three songs for over 5 seconds each, heart two of them, then open Playlists; Recently played lists all three newest first, Favourites lists the two hearted, and Clear history empties only Recently played.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-playlists/epic-playlists.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/favourites-recents-settings/EXPERIENCE.md#favourites
- design — _bmad-output/ux/favourites-recents-settings/EXPERIENCE.md#recents
- design — _bmad-output/ux/now-playing/EXPERIENCE.md
- design — _bmad-output/ux/favourites-recents-settings/mockups/favourites-recents-settings.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-5, AD-6)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S6.1 to S6.3

## Notes

- Decision (2026-12-24): recently played counts real playing time; repeat-one moves the song to the top once.
- Source conflict: E02-REQ-16 removes a deleted song from favourites at the next scan; Favourites shows it greyed until then (E05-REQ-47).

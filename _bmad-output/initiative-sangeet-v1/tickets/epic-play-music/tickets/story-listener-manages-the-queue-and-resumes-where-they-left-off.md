---
id: 3
type: story
title: "Listener manages the queue and resumes where they left off"
parent: epic-play-music
covers: [E04-REQ-55, E04-REQ-56, E04-REQ-57, E04-REQ-58, E04-REQ-59, E04-REQ-60, E04-REQ-61, E04-REQ-62, E04-REQ-63, E04-REQ-64, E04-REQ-65, E04-REQ-66, E04-REQ-67, E04-REQ-68, E04-REQ-69, E04-REQ-70, E04-REQ-71, E04-REQ-72, E04-REQ-73, E04-REQ-74, E04-REQ-75, E04-REQ-76, E04-REQ-77]
okrs: [OKR-2]
invariants: [INV-2, INV-3, INV-4, INV-6, INV-9]
context: [_bmad-output/ux/queue/EXPERIENCE.md, _bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [2]
refined: true
hitl: false
risk: high
---

# Listener manages the queue and resumes where they left off

## Description

A listener sees and edits the play queue, then reopens the app, even after a kill or restart, to find the last song, position, queue, shuffle, repeat and speed restored and paused.

## Requirements

- **E04-REQ-55 — Queue view:** WHEN the listener taps the queue button, Sangeet shall open a queue sheet with Now playing, Playing next and Next from groups.
- **E04-REQ-56 — Shuffled label:** WHILE shuffle is on, the Next from group shall be labelled "Shuffled".
- **E04-REQ-57 — Jump to a row:** WHEN the listener taps a queue row, Sangeet shall jump playback to that song.
- **E04-REQ-58 — Reorder:** WHEN the listener drags a row, Sangeet shall reorder the queue and show "Order saved".
- **E04-REQ-59 — Row menu:** The queue row menu shall offer Play next and Remove from queue.
- **E04-REQ-60 — Play next:** WHEN the listener chooses Play next on a song, Sangeet shall put it at the top of Playing next.
- **E04-REQ-61 — Add to queue:** WHEN the listener chooses Add to queue on a song, Sangeet shall put it at the end of Playing next.
- **E04-REQ-62 — Repeated songs:** Sangeet shall allow the same song in the queue more than once.
- **E04-REQ-63 — Remove current:** WHEN the listener removes the current song, Sangeet shall play the next song.
- **E04-REQ-64 — Clear queue:** WHEN the listener confirms Clear, Sangeet shall remove upcoming songs and keep the current song playing.
- **E04-REQ-65 — Empty queue states:** IF nothing is queued after the current song, THEN the queue shall show "That's the last song" and hide Clear.
- **E04-REQ-66 — Playlist untouched:** Queue edits shall not change any playlist.
- **E04-REQ-67 — Large queue:** WHEN the queue holds 5,000 songs, the queue sheet shall scroll without stalls.
- **E04-REQ-68 — Unavailable hidden:** The queue sheet shall not list unavailable songs.
- **E04-REQ-69 — Queue VoiceOver:** Queue rows shall read "Title, artist, position N of M" and offer Move up, Move down and Move to top.
- **E04-REQ-70 — Save session:** Sangeet shall save the queue, order, current song, position, shuffle, repeat and speed every 30 seconds while playing, and on pause, song change and background.
- **E04-REQ-71 — Restore session:** WHEN Sangeet launches, it shall show the last song at its saved position in the dock card with queue, shuffle, repeat and speed restored.
- **E04-REQ-72 — Restore never plays:** WHEN Sangeet restores a session, it shall stay paused until the listener presses play.
- **E04-REQ-73 — Missing songs dropped:** IF a saved song file is missing, THEN Sangeet shall drop it from the restored queue.
- **E04-REQ-74 — Missing current song:** IF the saved current song is missing, THEN Sangeet shall start with an empty player.
- **E04-REQ-75 — Position past end:** IF the saved position is past the song's end, THEN Sangeet shall start the song at 0:00.
- **E04-REQ-76 — Corrupt session:** IF the saved session is unreadable, THEN Sangeet shall ignore it and start clean.
- **E04-REQ-77 — Restore without scan:** WHEN Sangeet restores a session, it shall show the dock card without waiting for the library scan.

## Invariants & Boundaries

- Binding invariants: `INV-2` (relative paths in the saved session), `INV-3` (paused on launch), `INV-4` (unavailable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: Now Playing controls and playback rules from stories 1 and 2.
- Out: the Favourite entry in queue menus (favourites epic); sleep timer and gapless.
- A hard kill can lose up to 30 seconds of position.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-55, 56, 57 | Open queue with a user-added song and shuffle on | Three groups, "Shuffled" label; row tap jumps | Component test |
| E04-REQ-58, 59 | Drag a row across groups; open row menu | Order saved; Play next and Remove offered | Component test |
| E04-REQ-60, 61, 62 | Play next, Add to queue, same song twice | Top of Playing next; end of Playing next; both entries kept | Unit test of queue service |
| E04-REQ-63, 64, 65 | Remove current song; Clear with confirm; last song | Next song plays; upcoming gone, current kept; last-song message, Clear hidden | Unit test, component test |
| E04-REQ-66, 67, 68 | Playlist after queue edits; 5,000-song queue; unavailable song | Playlist unchanged; smooth scroll; song not listed | Unit test; device check for scroll |
| E04-REQ-69 | VoiceOver on a row | Position read; three move actions | Manual check |
| E04-REQ-70 | Play 40 s, pause, change song, background | Snapshots at 30 s and on each event | Unit test with fake clock |
| E04-REQ-71, 72 | Kill app and relaunch | Dock card shows last song, paused; no sound | Simulator check, unit test |
| E04-REQ-73, 74, 75, 76 | Delete saved files; position past end; corrupt snapshot | Missing dropped or empty player; starts at 0:00; clean start | Unit test with fixtures |
| E04-REQ-77 | Relaunch with a slow scan | Dock card appears before scan ends | Simulator check

Verify: Queue five songs with one Play next, reorder, remove the current one, then kill the app mid-song and reopen; the queue edits hold and the app restores the last song paused within 30 seconds of where you stopped.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-play-music/epic-play-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/queue/EXPERIENCE.md#layout
- design — _bmad-output/ux/queue/EXPERIENCE.md#interactions
- design — _bmad-output/ux/queue/EXPERIENCE.md#states
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#states
- design — _bmad-output/ux/queue/mockups/queue.html
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-3, AD-9 session snapshot)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S3.7 and S4.4

## Notes

- Decision (2026-12-24): session saves every 30 seconds plus on pause, song change and background.
- Check beyond criteria (risk high): kill the app during a save and confirm the next launch starts clean.

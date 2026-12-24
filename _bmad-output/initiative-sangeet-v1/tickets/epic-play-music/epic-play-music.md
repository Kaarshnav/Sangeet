---
tracker_id: ""
type: epic
title: "Play music"
parent: "initiative-sangeet-v1"
covers: ["CAP-4"]
okrs: ["OKR-2"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/ux/now-playing/EXPERIENCE.md", "_bmad-output/ux/queue/EXPERIENCE.md"]
after: ["epic-browse-find-music"]
refined: true
risk: high
---

# Play music

## Description

A listener plays songs in the background and from the lock screen, with Now Playing, mini-player, queue, shuffle, repeat, speed, 30-second jump and last-session restore. Source stories: E3 and E4 (S3.1-S3.9, S4.1-S4.4), UX now-playing and queue.

## Outcome

A listener plays songs in the background and from the lock screen, with Now Playing, mini-player, queue, shuffle, repeat, speed, 30-second jump and last-session restore.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-3 — Paused on launch:** Sangeet shall not start playback by itself on launch or session restore.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

Playback and system

- **E04-REQ-01 — Basic controls:** Sangeet shall play, pause, seek and skip MP3, M4A and FLAC songs.
- **E04-REQ-02 — Background playback (OKR-2):** WHILE the screen is locked or another app is open, Sangeet shall keep playing.
- **E04-REQ-03 — Lock screen info:** Sangeet shall give iOS the title, artist, cover, position and duration of the current song.
- **E04-REQ-04 — Remote commands:** WHEN the lock screen, Control Center or a headphone button sends play, pause, next, previous or seek, Sangeet shall carry it out.
- **E04-REQ-05 — Progress at any speed:** WHILE the speed is not 1.0x, the lock-screen progress shall match the position in the app.
- **E04-REQ-06 — Interruption pauses:** WHEN a call or another app's audio interrupts, Sangeet shall pause.
- **E04-REQ-07 — Interruption resumes:** WHEN an interruption ends and the song was playing before it, Sangeet shall resume if iOS allows.
- **E04-REQ-08 — Paused stays paused:** IF the listener had paused before an interruption, THEN Sangeet shall stay paused when it ends.
- **E04-REQ-09 — Unplug pauses:** WHEN headphones are unplugged, Sangeet shall pause.
- **E04-REQ-10 — Plug-in stays quiet:** WHEN headphones are plugged in, Sangeet shall not start playback.
- **E04-REQ-11 — Previous within 3 s:** WHEN the listener taps Previous within 3 seconds of a song's start, Sangeet shall go to the previous song.
- **E04-REQ-12 — Previous after 3 s:** WHEN the listener taps Previous after 3 seconds, Sangeet shall restart the current song.
- **E04-REQ-13 — Previous on first song:** WHEN the listener taps Previous within 3 seconds on the first song, Sangeet shall go to 0:00.
- **E04-REQ-14 — Next:** WHEN the listener taps Next, Sangeet shall play the next song in the queue.
- **E04-REQ-15 — Next on last song:** IF the listener taps Next on the last song with repeat off, THEN Sangeet shall stay on it, paused.
- **E04-REQ-16 — Natural end:** WHEN the last song ends with repeat off, Sangeet shall stay on it, paused at 0:00.
- **E04-REQ-17 — Rapid taps:** WHEN the listener taps Next or Previous rapidly, Sangeet shall end on the song the last tap selects.
- **E04-REQ-18 — Unavailable songs skipped:** IF a song file is missing, THEN Sangeet shall skip it in playback.
- **E04-REQ-19 — Unplayable songs skipped:** IF a song fails to play, THEN Sangeet shall skip to the next song and show "Couldn't play this file. It may be damaged. Skipped to the next track."
- **E04-REQ-20 — Skip loop limit:** IF five songs in a row fail to play, THEN Sangeet shall stop skipping and show a message.
- **E04-REQ-21 — Only song unplayable:** IF the only queued song fails to play, THEN Sangeet shall stop and show the message without crashing.
- **E04-REQ-22 — Unplayable marker:** Sangeet shall mark a song that failed to play with a small warning icon in song lists.
- **E04-REQ-23 — Protected files:** IF an M4A file is DRM-protected, THEN the message shall say the file is protected.

Now Playing, mini-player and controls

- **E04-REQ-24 — Same state everywhere:** The dock card and Now Playing shall show the same song, position and play state.
- **E04-REQ-25 — Card opens player:** WHEN the listener taps the dock card, Sangeet shall open Now Playing.
- **E04-REQ-26 — Portrait layout:** Now Playing shall show top bar, artwork, title, artist, seek bar, shuffle, previous, play/pause, next, repeat and a speed chip.
- **E04-REQ-27 — Landscape layout:** In landscape, Now Playing shall show the artwork at left and the title and controls at right.
- **E04-REQ-28 — Collapse:** WHEN the listener collapses Now Playing or swipes down, Sangeet shall return to the library with playback continuing.
- **E04-REQ-29 — Seek bar:** WHEN the listener taps or drags the seek bar, Sangeet shall move to that position, with elapsed at left and remaining at right.
- **E04-REQ-30 — Long durations:** IF a song is over one hour, THEN the times shall show as h:mm:ss.
- **E04-REQ-31 — Next long press:** WHEN the listener long-presses Next, Sangeet shall jump 30 seconds forward once and show "+30s".
- **E04-REQ-32 — Previous long press:** WHEN the listener long-presses Previous, Sangeet shall jump 30 seconds back once, to 0:00 at the lowest, and show "-30s".
- **E04-REQ-33 — Jump past the end:** IF a forward jump passes the song's end, THEN Sangeet shall go to the next song.
- **E04-REQ-34 — Long press only jumps:** WHEN a long press jumps, Sangeet shall not also change song.
- **E04-REQ-35 — Jump while paused:** WHILE paused, a long-press jump shall move the position and stay paused.
- **E04-REQ-36 — Jump in song time:** At any speed, a jump shall move 30 seconds of song time.
- **E04-REQ-37 — Card long press:** WHEN the listener long-presses Next on the dock card, Sangeet shall jump 30 seconds forward.
- **E04-REQ-38 — Jump for VoiceOver:** Next and Previous shall offer VoiceOver actions "Skip forward 30 seconds" and "Skip back 30 seconds".
- **E04-REQ-39 — Shuffle on:** WHEN shuffle turns on, Sangeet shall keep the current song first and play the rest in random order without repeats.
- **E04-REQ-40 — Shuffle off:** WHEN shuffle turns off, Sangeet shall keep the current song and restore the original order after it.
- **E04-REQ-41 — Shuffle indicator:** Shuffle and repeat shall show their on-state with a red icon and a dot, not by color alone.
- **E04-REQ-42 — Repeat modes:** WHEN the listener taps Repeat, Sangeet shall cycle off, all, one, and show one as ①.
- **E04-REQ-43 — Repeat one and Next:** WHILE repeat one is on, a tap on Next shall go to the next song.
- **E04-REQ-44 — Repeat all with shuffle:** WHEN a repeat-all shuffled cycle ends, Sangeet shall reshuffle without playing the same song twice in a row.
- **E04-REQ-45 — Speed choices:** The speed chip shall open a sheet offering 0.5, 0.75, 1, 1.25, 1.5 and 2 times.
- **E04-REQ-46 — Speed persists:** Sangeet shall keep the pitch natural and apply the chosen speed to following songs.
- **E04-REQ-47 — Speed range:** IF a saved speed is outside 0.5 to 2.0, THEN Sangeet shall clamp it to the nearest limit.
- **E04-REQ-48 — Adaptive backdrop:** Now Playing shall show a blurred cover with a dominant-color wash and a scrim, crossfading in 400 ms on song change.
- **E04-REQ-49 — Reduce Motion:** WHILE Reduce Motion is on, Sangeet shall show no backdrop crossfade and no pulse animation.
- **E04-REQ-50 — No artwork:** IF a song has no artwork, THEN Now Playing shall show the Sangeet mark tile and the file name as title.
- **E04-REQ-51 — File not found:** IF the current song file is missing, THEN Now Playing shall dim the controls and show "File not found. It may have been deleted or renamed."
- **E04-REQ-52 — Nothing playing:** IF the queue is empty, THEN Now Playing shall show "Nothing playing", "Pick a song from your library to start." and a Browse library button.
- **E04-REQ-53 — Player VoiceOver:** Every Now Playing control shall have a VoiceOver label, and the seek bar shall be adjustable and read position of duration.
- **E04-REQ-54 — Player Dynamic Type:** At accessibility text sizes, artwork shall shrink first and controls shall stay at least 44pt.

Queue and session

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

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Background playback, lock screen, interruptions, skipping and unplayable files | E04-REQ-01 to E04-REQ-23 | INV-1, INV-3, INV-4, INV-5, INV-7 | OKR-2 |
| **S2** | Now Playing, dock card, 30-second jump, shuffle, repeat, speed | E04-REQ-24 to E04-REQ-54 | INV-3, INV-6, INV-7, INV-9 | OKR-2 |
| **S3** | Queue view and last-session restore | E04-REQ-55 to E04-REQ-77 | INV-2, INV-3, INV-4, INV-6, INV-9 | OKR-2 |

## Done when

- Audio continues with the screen locked, through interruptions and headphone unplug.
- Mini-player and Now Playing always show the same state.
- Killing the app and reopening restores track, position, queue, shuffle, repeat and speed, paused.
- Unplayable files are skipped with a message; shuffle, repeat, speed and queue edits behave as specified.

## Boundaries

- Non-goal: sleep timer, gapless (could).
- Non-goal: equalizer (v2); the top-bar slot stays hidden.
- Non-goal: lock-screen long press, iOS-owned (S3.3).

- Touch point: the heart and "+ Playlist" controls on Now Playing — added by their epics; owners: epic-favourites-recents, epic-playlists.
- Touch point: the Favourite entry in queue and song ⋯ menus — owner: epic-favourites-recents.
- Touch point: the song ⋯ menu entries Play next and Add to queue are wired here onto the rows built in epic-browse-find-music.
- Touch point: counting a song as recently played after 5 seconds — owner: epic-favourites-recents.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- ux — _bmad-output/ux/now-playing/EXPERIENCE.md
- ux — _bmad-output/ux/queue/EXPERIENCE.md
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-3, AD-4, AD-10)

## Notes

- Decision (2026-12-23): E3 and E4 merged into one epic; they share the Now Playing screen and engine lane.
- Decision (2026-12-24): Previous within 3 seconds goes to the previous song and after 3 seconds restarts it; on the first song it goes to 0:00. This follows the UX contract (INV-9) and supersedes the architecture spine's "always previous, wraps" rule.
- Decision (2026-12-24): Next on the last song with repeat off stays on it, paused. This follows the UX handoff and supersedes the spine's "wrap to first" rule.
- Decision (2026-12-24): session position saves every 30 seconds while playing, and on pause, song change and background; a hard kill can lose up to 30 seconds (spine decision).
- Source conflict: arch-spine AD-10 (Previous always goes back, wraps; Next on the last song wraps) differs from the UX handoff and Now Playing contract; the UX rules were chosen. Offer Winston a spine update in a fresh chat.
- Assumption: five failed songs in a row stop the skip loop (E04-REQ-20); no number was decided.
- Assumption: the "stopped skipping" message in E04-REQ-20 has no designed copy; the builder writes a short plain sentence.
- Assumption: the Now Playing heart and "+ Playlist" controls are added by their epics, so this epic's layout leaves their slots out.
- Open question: the lock-screen long press and which commands iOS shows are verified on device in the foundation spike (owner: user, spike 1.2).

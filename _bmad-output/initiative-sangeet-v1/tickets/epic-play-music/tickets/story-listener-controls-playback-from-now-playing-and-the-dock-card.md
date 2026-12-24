---
id: 2
type: story
title: "Listener controls playback from Now Playing and the dock card"
parent: epic-play-music
covers: [E04-REQ-24, E04-REQ-25, E04-REQ-26, E04-REQ-27, E04-REQ-28, E04-REQ-29, E04-REQ-30, E04-REQ-31, E04-REQ-32, E04-REQ-33, E04-REQ-34, E04-REQ-35, E04-REQ-36, E04-REQ-37, E04-REQ-38, E04-REQ-39, E04-REQ-40, E04-REQ-41, E04-REQ-42, E04-REQ-43, E04-REQ-44, E04-REQ-45, E04-REQ-46, E04-REQ-47, E04-REQ-48, E04-REQ-49, E04-REQ-50, E04-REQ-51, E04-REQ-52, E04-REQ-53, E04-REQ-54]
okrs: [OKR-2]
invariants: [INV-3, INV-6, INV-7, INV-9]
context: [_bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [1]
refined: true
hitl: false
risk: medium
---

# Listener controls playback from Now Playing and the dock card

## Description

A listener opens the full-screen Now Playing and the dock card to seek, jump 30 seconds, shuffle, repeat and change speed over an adaptive cover backdrop. The heart and "+ Playlist" slots come from their own epics.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-3` (paused on launch), `INV-6` (accessibility), `INV-7` (rotation), `INV-9` (UX contract)
- Must not change: playback and system behaviour from story 1.
- Out: the queue sheet and session restore (story 3), the heart and "+ Playlist" controls, the equalizer, the lock screen.
- Previous and Next tap rules live in story 1; this story owns the long-press jump.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-24, 25 | Play a song; change it from the dock card | Card and Now Playing agree; card tap opens player | Component test |
| E04-REQ-26, 27, 28 | Portrait, landscape, collapse | Layouts as listed; playback continues | Simulator check |
| E04-REQ-29, 30 | Drag seek bar; 2-hour song | Position moves; h:mm:ss shown | Component test |
| E04-REQ-31 to 38 | Long press Next and Previous: mid-song, near end, near start, paused, 1.5x, on dock card | One 30-second song-time jump, cue shown, no song change, paused stays paused, both VoiceOver actions listed | Unit test of jump logic; simulator gesture check |
| E04-REQ-39, 40, 41 | Shuffle on then off mid-song; look at icon | Current first, original order restored; state shown without color alone | Unit test, component test |
| E04-REQ-42, 43, 44 | Cycle repeat; Next under repeat one; repeat all with shuffle | Modes, next song, no back-to-back repeat | Unit test |
| E04-REQ-45, 46, 47 | Pick 1.25x, next song, saved 3.0x | Sheet options; speed kept, pitch natural; clamped to 2.0x | Unit test, device check |
| E04-REQ-48, 49 | Change song with and without Reduce Motion | 400 ms crossfade; none with Reduce Motion | Component test |
| E04-REQ-50, 51, 52 | No art; missing file; empty queue | Mark tile; dimmed controls with message; empty state with button | Component test |
| E04-REQ-53, 54 | VoiceOver; largest text size | Labels and adjustable seek bar; art shrinks, controls 44pt | Manual check

Verify: Play a song, open Now Playing, shuffle, set repeat and 1.25x, long-press Next, rotate, collapse and compare with the dock card; every control matches the Now Playing contract, and Reduce Motion turns off the crossfade.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-play-music/epic-play-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#layout
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#backdrop
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#controls
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#states
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#a11y
- design — _bmad-output/ux/now-playing/mockups/now-playing.html
- design — _bmad-output/ux/library/EXPERIENCE.md#dock
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-3, AD-4)

## Notes

- Assumption: the heart and "+ Playlist" slots are added by the favourites and playlists epics.
- Check beyond criteria (risk medium): measure the blur and color wash on an iPhone 12-class device.

---
id: 1
type: story
title: "Listener plays songs in the background and from the lock screen"
parent: epic-play-music
covers: [E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12, E04-REQ-13, E04-REQ-14, E04-REQ-15, E04-REQ-16, E04-REQ-17, E04-REQ-18, E04-REQ-19, E04-REQ-20, E04-REQ-21, E04-REQ-22, E04-REQ-23]
okrs: [OKR-2]
invariants: [INV-1, INV-3, INV-4, INV-5, INV-7]
context: [_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md, _bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md]
after: [epic-browse-find-music]
refined: true
hitl: true
risk: high
---

# Listener plays songs in the background and from the lock screen

## Description

A listener plays MP3, M4A and FLAC songs that keep going with the screen locked, respond to lock-screen and headphone controls, and skip files that cannot play. A person tests lock screen, calls and headphones on a real iPhone.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-3` (paused on launch), `INV-4` (unavailable files), `INV-5` (unplayable files), `INV-7` (rotation)
- Must not change: the library, tag and database behaviour from earlier epics.
- Out: the Now Playing screen and queue view (stories 2 and 3); the lock screen's own layout and any long press there belong to iOS.
- Playback sits behind the PlayerEngine port; screens never import the audio library.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-01, 02 | MP3, M4A, FLAC played; lock screen; switch apps | Audio continues in each case | Device check (hitl) |
| E04-REQ-03, 04, 05 | Lock screen and Control Center at 1x and 1.5x; headphone buttons | Metadata correct; controls work; progress matches app | Device check (hitl) |
| E04-REQ-06, 07, 08 | Call arrives and ends; user-paused case | Pauses, resumes only if playing before | Device check; unit test of interruption handler with a fake engine |
| E04-REQ-09, 10 | Unplug and plug in headphones | Pause on unplug; no start on plug-in | Device check; unit test |
| E04-REQ-11, 12, 13 | Previous at 2 s, at 10 s, and on the first song | Previous song; restart; 0:00 | Unit test of playback service |
| E04-REQ-14, 15, 16 | Next mid-queue and on last song; last song ends | Next song; stays on last, paused; paused at 0:00 | Unit test |
| E04-REQ-17 | Ten rapid Next taps | Ends on the tenth song after the start | Unit test |
| E04-REQ-18 | Missing file in the queue | Skipped, no message | Unit test |
| E04-REQ-19, 20, 21 | One, then five, then only-song unplayable | Toast and skip; stop with message; stop without crash | Unit test with failing fake |
| E04-REQ-22 | Song that failed | Warning icon in song lists | Component test |
| E04-REQ-23 | DRM-protected M4A | Message says the file is protected | Unit test with typed error

Verify: On a real iPhone 12-class device, play one MP3, M4A and FLAC with the screen locked, change speed to 1.5x, use the lock screen and headphone buttons, take a call and unplug headphones; playback follows every rule above, and a corrupt file is skipped with the message.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-play-music/epic-play-music.md, section Requirements
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#states
- design — _bmad-output/ux/now-playing/EXPERIENCE.md#controls
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-3, AD-4, AD-10)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section E3
- spike — docs/spike-s0-3-playback.md

## Notes

- Source conflict settled (2026-12-24): see the epic Notes for Previous and Next on the last song.
- Assumption: five failed songs in a row stop skipping.
- Check beyond criteria (risk high): play for two hours with the screen off and record memory use in the plan.
- Needs the chosen audio library from spike 1.2 results.

---
tracker_id: ""
type: epic
title: "Play music"
parent: "initiative-sangeet-v1"
covers: ["CAP-4"]
okrs: ["OKR-2"]
invariants: ["INV-1", "INV-3", "INV-5", "INV-6", "INV-7", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-browse-find-music"]
refined: false
risk: high
---

# Play music

## Description

A listener plays songs in the background and from the lock screen, with Now Playing, mini-player, queue, shuffle, repeat, speed, 30-second jump and last-session restore. Source stories: E3 and E4 (S3.1-S3.9, S4.1-S4.4), UX now-playing and queue.

## Outcome

A listener plays songs in the background and from the lock screen, with Now Playing, mini-player, queue, shuffle, repeat, speed, 30-second jump and last-session restore.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-3 — Paused on launch:** Sangeet shall not start playback by itself on launch or session restore.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- Audio continues with the screen locked, through interruptions and headphone unplug.
- Mini-player and Now Playing always show the same state.
- Killing the app and reopening restores track, position, queue, shuffle, repeat and speed, paused.
- Unplayable files are skipped with a message; shuffle, repeat, speed and queue edits behave as specified.

## Boundaries

- Non-goal: sleep timer, gapless (could).
- Non-goal: equalizer (v2); the top-bar slot stays hidden.
- Non-goal: lock-screen long press, iOS-owned (S3.3).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

## Notes

- Decision (2026-12-23): E3 and E4 merged into one epic; they share the Now Playing screen and engine lane.

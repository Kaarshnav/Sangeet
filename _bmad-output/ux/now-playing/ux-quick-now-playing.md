---
title: "Sangeet Now Playing: Quick UX Spec"
template: ux-quick
version: 1.0.0
category: ux-product
description: "Lightweight single-flow UX spec for the Sangeet full-screen player."
agents: [bmad-agent-ux-designer]
companions: [EXPERIENCE.md]
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources: [../../branding/DESIGN.md, ../../sangeet-v1-docs/02-requirements.md, ../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Sangeet Now Playing: Quick UX Spec

## Table of Contents
- [Goal and surfaces](#goal-and-surfaces)
- [Key flow](#key-flow)
- [States and microcopy](#states-and-microcopy)
- [Visual direction and mockups](#visual-direction-and-mockups)
- [Open questions](#open-questions)

## Goal and surfaces
Design the full-screen player (story S3.6, with S3.9, S4.1-4.3) for iPhone portrait and landscape. Contract: [EXPERIENCE.md](EXPERIENCE.md) (wins on conflict with the mockup). Tokens: [DESIGN.md](../../branding/DESIGN.md).

## Key flow
Meera opens Sangeet after copying an album into the Files app.
1. She taps a song in the library; the mini-player appears and she taps it to open Now Playing.
2. The screen fills with the album's colors and the track plays.
3. She drags the seek bar, taps ♡ to favourite, and sets speed to 1.25×.
4. Climax: she long-presses Next to skip 30 seconds past a slow intro; a "+30s" cue confirms.
5. Failure branch: the next file is damaged; a toast says "Couldn't play this file…" and the next track starts.
Exit: swipe down; music keeps playing in the mini-player.

## States and microcopy
See [EXPERIENCE.md#states](EXPERIENCE.md#states): playing, paused, no artwork, file unavailable, unplayable, empty queue, restoring session, dark, landscape, large text.

## Visual direction and mockups
Inherits the Sangeet brand: saffron accent, glass controls over an artwork-driven blurred backdrop. Interactive mockup: [mockups/now-playing.html](mockups/now-playing.html) (switch covers, states, landscape, large text, dark).

## Open questions
- Decided by user: last track ends with repeat off stays paused on that track; speed chip and + Playlist stay on the main screen. Landscape collapse gesture: swipe down (to confirm in build).

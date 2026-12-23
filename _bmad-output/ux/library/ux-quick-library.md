---
title: "Sangeet Library and Mini-player: Quick UX Spec"
template: ux-quick
version: 1.0.0
category: ux-product
description: "Lightweight single-flow UX spec for the Sangeet library tabs and mini-player."
agents: [bmad-agent-ux-designer]
companions: [EXPERIENCE.md]
status: final
created: "2026-12-23"
updated: "2026-12-23"
---

# Sangeet Library and Mini-player: Quick UX Spec

## Goal and surfaces
Home, Library, Playlists, Search and the floating dock with the now-playing card (option C). Contract: [EXPERIENCE.md](EXPERIENCE.md). Mockup: [mockups/library.html](mockups/library.html). Tokens: [DESIGN.md](../../branding/DESIGN.md).

## Key flow
Meera opens the app, sees her songs in Tracks, taps one; the mini-player appears. She browses Albums while it plays, taps the mini-player to open Now Playing. Failure branch: scanning in background shows a banner without hiding songs.

## States and microcopy
See [EXPERIENCE.md#states](EXPERIENCE.md#states).

## Visual direction and mockups
Clean white library, saffron for the active tab and playing track, floating rounded mini-player with a thin progress line.

## Open questions
- Decided: equalizer icon slot designed, hidden in v1.
- Decided: Continue card and dock card may both show the current song on Home.

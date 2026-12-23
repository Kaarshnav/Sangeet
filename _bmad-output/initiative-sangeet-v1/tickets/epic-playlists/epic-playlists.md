---
tracker_id: ""
type: epic
title: "Playlists"
parent: "initiative-sangeet-v1"
covers: ["CAP-5"]
okrs: ["OKR-3"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-6", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-play-music"]
refined: false
risk: medium
---

# Playlists

## Description

A listener creates and manages playlists, adds songs from any song or from an Add songs picker, and playlists survive file changes. Source stories: E5 (S5.1-S5.5), UX playlist-detail and pickers-and-import.

## Outcome

A listener creates and manages playlists, adds songs from any song or from an Add songs picker, and playlists survive file changes.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- Create, rename, delete, reorder and play or shuffle a playlist work and persist across restart and update.
- A duplicate add is blocked with Already in this playlist; bulk adds report how many were added.
- Missing files stay as Unavailable and become playable again if the file returns.

## Boundaries

- Non-goal: smart or shared playlists.
- Non-goal: carrying links across renamed or moved files (D2).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

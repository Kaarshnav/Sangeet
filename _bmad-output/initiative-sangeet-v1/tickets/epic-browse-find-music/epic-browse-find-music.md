---
tracker_id: ""
type: epic
title: "Browse and find music"
parent: "initiative-sangeet-v1"
covers: ["CAP-3"]
okrs: []
invariants: ["INV-1", "INV-4", "INV-6", "INV-7", "INV-8", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-library-scan-first-run"]
refined: false
risk: medium
---

# Browse and find music

## Description

A listener browses Home, Songs, Albums, Artists and Folders, opens album and artist pages, and searches, all inside the dock, top bar and theme shell. Source stories: E2 (S2.1-S2.6), UX library and album-artist-detail; Home and theme choice are new.

## Outcome

A listener browses Home, Songs, Albums, Artists and Folders, opens album and artist pages, and searches, all inside the dock, top bar and theme shell.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- A 1,000-track list scrolls smoothly and tapping a song replaces the queue.
- Light, Dark and System themes apply immediately and persist.
- Search filters songs, albums and artists as the user types; the empty result shows a message.
- Home Continue listening and Recently played carousel render real data once their sources exist.

## Boundaries

- Non-goal: sorting (S2.7, moved to v2) and Genres (could).
- Non-goal: search results grouped by type (not designed; v1 shows one list).
- Non-goal: the Settings screen body (Settings epic).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

## Notes

- Decision (2026-12-23): Home screen lives in this epic; its Recently played carousel fills in after the favourites and recents epic.
- Decision (2026-12-23): landscape for non-Now-Playing screens uses wider rows and a compact bottom dock (HANDOFF default); left rail not chosen.

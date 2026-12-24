---
tracker_id: ""
type: epic
title: "Favourites and recently played"
parent: "initiative-sangeet-v1"
covers: ["CAP-6"]
okrs: ["OKR-3"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-6", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-play-music"]
refined: false
status: dropped
risk: low
---

# Favourites and recently played

## Description

A listener hearts songs, sees a Favourites list, and sees the last 100 played songs. Source stories: E6 (S6.1-S6.3), UX favourites-recents-settings.

## Outcome

A listener hearts songs, sees a Favourites list, and sees the last 100 played songs.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- The heart shows the same state everywhere and Favourites lists play and shuffle.
- A song counts as recent after 5 seconds, newest first, no duplicates, capped at 100, with Clear history.

## Boundaries

- Non-goal: play counts or statistics.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

## Notes

- Dropped: merged into epic-playlists (now "Playlists, favourites and recents") on 2026-12-24; both share the list layout, song menus and sheets, and each was too small alone. Its requirements live in epic-playlists as E05-REQ-38 to E05-REQ-62.

---
tracker_id: ""
type: epic
title: "Settings and About"
parent: "initiative-sangeet-v1"
covers: ["CAP-7"]
okrs: []
invariants: ["INV-1", "INV-6", "INV-8", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-browse-find-music"]
refined: false
risk: low
---

# Settings and About

## Description

A listener opens Settings from any screen to rescan, find the Files folder, change theme and read privacy and help text. Source stories: New (HANDOFF items 2 to 4), UX favourites-recents-settings; carries S1.2 help text.

## Outcome

A listener opens Settings from any screen to rescan, find the Files folder, change theme and read privacy and help text.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- Settings is reachable from every screen except Now Playing, the queue and Settings itself.
- Rescan, supported formats, theme, privacy statement and renamed-or-moved-file help are present with the exact strings.

## Boundaries

- Non-goal: equalizer entry (hidden in v1).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

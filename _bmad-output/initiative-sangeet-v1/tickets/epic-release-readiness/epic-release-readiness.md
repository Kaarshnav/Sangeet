---
tracker_id: ""
type: epic
title: "Quality and release readiness"
parent: "initiative-sangeet-v1"
covers: ["CAP-8"]
okrs: ["OKR-1", "OKR-2"]
invariants: ["INV-1", "INV-6", "INV-7", "INV-8"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-playlists", "epic-favourites-recents", "epic-settings-about"]
refined: false
risk: medium
---

# Quality and release readiness

## Description

The v1 app is verified accessible, private, fast on a large library and tested on a real iPhone, with its mono icon and launch screen in place. Source stories: E7 (S7.1-S7.5), UX acceptance checklist; E8 deferred.

## Outcome

The v1 app is verified accessible, private, fast on a large library and tested on a real iPhone, with its mono icon and launch screen in place.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.

## Done when

- With 5,000 tracks, startup, scrolling and search stay responsive and results are recorded.
- No network requests are observed and the privacy text in Settings is true.
- A written device test pass covers background playback, interruptions, lock screen and a first-run user.
- Light, Dark and System pass AA contrast; large Dynamic Type clips nothing on the smallest screen.

## Boundaries

- Non-goal: App Store submission and pricing (E8, later).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

## Notes

- Open question: Launch screen and splash are not designed; Sally to design (fresh chat) before the icon and launch story is built.

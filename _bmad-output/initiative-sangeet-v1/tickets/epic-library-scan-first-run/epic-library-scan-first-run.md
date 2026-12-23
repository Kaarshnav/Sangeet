---
tracker_id: ""
type: epic
title: "Library scan and first run"
parent: "initiative-sangeet-v1"
covers: ["CAP-2"]
okrs: ["OKR-1"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-5", "INV-6", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: ["epic-foundation-spikes"]
refined: false
risk: medium
---

# Library scan and first run

## Description

A new listener sees how to add music, and files copied into the Sangeet folder or sent by Open in or AirDrop appear in the library. Source stories: E1 (S1.1-S1.5), UX empty-state and pickers-and-import (import sheet).

## Outcome

A new listener sees how to add music, and files copied into the Sangeet folder or sent by Open in or AirDrop appear in the library.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- Copied files appear on launch and on return to foreground without blocking the UI.
- Removed, renamed and damaged files behave as decided (D1, D2) with no crash.
- The empty state shows until the first track exists.
- Open in and AirDrop copy the file in with duplicate and unsupported-file handling.

## Boundaries

- Non-goal: browse screens (next epic).
- Non-goal: Settings help text, owned by the Settings epic.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

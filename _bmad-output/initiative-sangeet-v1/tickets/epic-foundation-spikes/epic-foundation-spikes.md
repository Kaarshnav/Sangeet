---
tracker_id: ""
type: epic
title: "Foundation and risk spikes"
parent: "initiative-sangeet-v1"
covers: ["CAP-1"]
okrs: ["OKR-2"]
invariants: ["INV-1", "INV-2", "INV-5"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: []
refined: false
risk: high
---

# Foundation and risk spikes

## Description

A running iPhone app skeleton, a visible Sangeet folder in Files, and written proof that audio playback, tag reading and the database work before screens are built. Source stories: E0 (S0.1-S0.5).

## Outcome

A running iPhone app skeleton, a visible Sangeet folder in Files, and written proof that audio playback, tag reading and the database work before screens are built.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.

## Done when

- A real iPhone plays MP3, M4A and FLAC in the background with lock-screen controls, and the chosen audio library is written down.
- 1,000 mixed files scan with tags and art read, with time and UI responsiveness recorded.
- Data survives restart and the schema uses versioned migrations.

## Boundaries

- Non-goal: any finished screen; screens start in the next epics.
- Non-goal: equalizer (v2).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory

## Notes

- Open question: Does Open Files at the Sangeet folder work on iOS? Verify in the build (S1.4 fallback text exists).

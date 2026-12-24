---
id: 2
type: story
title: "Developer hardens the tag reader before real libraries are scanned"
parent: epic-foundation-spikes
covers: [E01-REQ-19, E01-REQ-20, E01-REQ-21, E01-REQ-22, E01-REQ-23, E01-REQ-24]
invariants: [INV-1, INV-2, INV-5]
context: [_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md, _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md]
after: [1]
refined: true
hitl: true
risk: high
---

# Developer hardens the tag reader before real libraries are scanned

## Description

A malformed audio file can no longer take the app down, compressed tags are read, and the TagLib licence, source pin and NOTICE are recorded. A person runs the fuzz set on the iPhone.

## Requirements

- **E01-REQ-19 — Malformed tags (INV-5):** WHEN the tag reader meets a malformed or fuzzed file, the app shall skip that file and keep running.
- **E01-REQ-20 — Compressed frames:** The tag reader shall read ID3v2 frames that use compression.
- **E01-REQ-21 — Licence recorded:** The repository shall state the TagLib licence chosen and ship a NOTICE file naming it.
- **E01-REQ-22 — Pinned source:** The TagLib source fetched at pod install shall be pinned by commit or checksum.
- **E01-REQ-23 — Case folding:** IF the iPhone file system treats names that differ only in non-ASCII letter case as one file, THEN Sangeet shall hold one track row for them.
- **E01-REQ-24 — Checks stay green:** WHEN hardening is done, TypeScript, lint, Jest and the Simulator build shall pass.

## Invariants & Boundaries

- Binding invariants: `INV-1` (no networking added), `INV-2` (relative paths), `INV-5` (no crash on bad files)
- Must not change: tag fields and art cache behaviour proven in story 1.
- Out: the scan feature itself (epic 2); the Release plist networking key (epic-release-readiness).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-19 | Fuzzed, truncated and bit-flipped MP3, M4A and FLAC files | Each skipped with an error record; app keeps running | Harness run on device |
| E01-REQ-20 | MP3 with a compressed ID3v2 frame | Frame text is read | Fixture test or harness run |
| E01-REQ-21 | Open the repository root | Licence choice stated; NOTICE names TagLib and its licence | File review |
| E01-REQ-22 | Run pod install twice | Same TagLib source both times, pinned by commit or checksum | Command run |
| E01-REQ-23 | Two files named `Ärger.mp3` and `ärger.mp3` | One track row, or two rows if the device treats them as distinct files | Device check, unit test |
| E01-REQ-24 | `npx tsc --noEmit`, lint, Jest, Simulator build | All pass | CLI |

Verify: Scan a folder holding 50 corrupt and fuzzed files on the iPhone and see the scan finish with each bad file listed as skipped.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-foundation-spikes/epic-foundation-spikes.md, section Requirements
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-5, AD-8)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section S0.4
- plan — _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md, deferred items

## Notes

- hitl step: the person runs the fuzz set and the case-folding check on the iPhone.
- Assumption: enabling zlib is the fix for E01-REQ-20; the builder may pick another way that meets the requirement.
- Assumption: the licence (MPL or LGPL) is the builder's call, recorded in the NOTICE.
- Check beyond criteria (risk high): run the fuzz set against Release as well as Debug.

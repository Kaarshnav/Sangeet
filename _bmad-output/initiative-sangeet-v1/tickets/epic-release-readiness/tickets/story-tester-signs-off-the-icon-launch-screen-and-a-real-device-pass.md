---
id: 3
type: story
title: "Tester signs off the icon, launch screen and a real-device pass"
parent: epic-release-readiness
covers: [E08-REQ-26, E08-REQ-27, E08-REQ-28, E08-REQ-29, E08-REQ-30, E08-REQ-31, E08-REQ-32, E08-REQ-33, E08-REQ-34, E08-REQ-35, E08-REQ-36]
okrs: [OKR-1, OKR-2, OKR-3]
invariants: [INV-7, INV-8]
context: [_bmad-output/branding/BRAND.md, _bmad-output/branding/DESIGN.md, _bmad-output/ux/HANDOFF.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: [1, 2]
refined: true
hitl: true
risk: high
---

# Tester signs off the icon, launch screen and a real-device pass

## Description

The app ships its mono icon and a plain launch screen, and a tester writes a full device pass: background play, interruptions, lock screen, rotation, a first-run user, and install and update paths. People run the pass and the first-run observation.

## Requirements

- **E08-REQ-26 — App icon:** The app icon shall be the black pulse mark on a white tile, one icon for every theme.
- **E08-REQ-27 — Launch screen:** The launch screen shall show the mono pulse mark centred on a white screen, with no text.
- **E08-REQ-28 — Background pass (OKR-2):** WHILE the screen is locked or after an app switch, playback shall continue in every run of the device test pass.
- **E08-REQ-29 — Interruptions pass:** The device test pass shall record the result of a call, Siri, an alarm and headphone unplug.
- **E08-REQ-30 — Lock screen pass:** The device test pass shall record lock-screen and Control Center title, art and controls.
- **E08-REQ-31 — Rotation (INV-7):** WHEN the device rotates during playback, audio shall keep playing at the same position.
- **E08-REQ-32 — First-run user (OKR-1):** WHEN a new user copies 100 MP3s with no help, they shall play a song within 2 minutes.
- **E08-REQ-33 — Install paths (OKR-3):** The device test pass shall cover a fresh install, an update that keeps playlists, favourites and recents, and a reinstall.
- **E08-REQ-34 — Real library:** The device test pass shall use a real library with mixed tags, non-English names and large files.
- **E08-REQ-35 — Two screen sizes:** The device test pass shall run on a small and a large iPhone screen.
- **E08-REQ-36 — Pass recorded:** The written pass shall mark each check pass or fail and raise a bug ticket for each fail.

## Invariants & Boundaries

- Binding invariants: `INV-7` (rotation keeps audio), `INV-8` (no Samsung assets)
- Must not change: app behaviour; failures become bug tickets.
- Out: App Store signing, listing and sample music (E8, later); dark or tinted icons.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-26, 27 | Install; view Home screen and launch | Black pulse on white icon in every theme; white launch screen with centred mark, no text | Manual on device |
| E08-REQ-28, 30 | Lock screen and app switch during playback in every run | Audio continues; title, art and controls shown | Manual on device |
| E08-REQ-29 | Call, Siri, alarm, headphone unplug | Result written for each | Manual on device |
| E08-REQ-31 | Rotate while playing | Audio and position unchanged | Manual on device |
| E08-REQ-32 | New user with 100 MP3s, no help, timed | Song playing within 2 minutes | Observed session |
| E08-REQ-33 | Fresh install; update; reinstall | Update keeps playlists, favourites, recents | Manual on device |
| E08-REQ-34, 35 | Real library; small and large iPhone | Checks pass on both | Manual on device |
| E08-REQ-36 | Open the written pass | Pass or fail per check; bug ticket per fail | Document review |

Verify: Hand a new user an iPhone with Sangeet and 100 MP3s on a computer; watch them add the songs and play one within 2 minutes without help, and see the result in the written pass.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-release-readiness/epic-release-readiness.md, section Requirements
- brand — _bmad-output/branding/BRAND.md
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/HANDOFF.md, section Decisions made during design
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S7.4 and S7.5

## Notes

- hitl steps: the person runs the device pass and observes the first-run user.
- Decision (2026-12-24): the launch screen is white with the centred mono mark and no text, in Light and Dark.
- Check beyond criteria (risk high): run the pass on the build the user would install from the last commit, not a developer build.

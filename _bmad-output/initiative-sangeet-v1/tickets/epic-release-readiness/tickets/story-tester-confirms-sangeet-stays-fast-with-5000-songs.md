---
id: 2
type: story
title: "Tester confirms Sangeet stays fast with 5,000 songs"
parent: epic-release-readiness
covers: [E08-REQ-17, E08-REQ-18, E08-REQ-19, E08-REQ-20, E08-REQ-21, E08-REQ-22, E08-REQ-23, E08-REQ-24, E08-REQ-25]
invariants: [INV-6]
context: [_bmad-output/ux/HANDOFF.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: ["epic-playlists", "epic-settings-about"]
refined: true
hitl: true
risk: medium
---

# Tester confirms Sangeet stays fast with 5,000 songs

## Description

A tester builds a 5,000-song library with 500 playlists and a 2,000-file folder, measures start, scroll, search, memory and battery on an iPhone 12-class device, and records the numbers. A person runs the 3-hour and 1-hour sessions.

## Requirements

- **E08-REQ-17 — Test library:** The repository shall hold a generator for a 5,000-song library, 500 playlists and a 2,000-file folder.
- **E08-REQ-18 — Cold start:** WHEN the app launches on an iPhone 12 with 5,000 songs, the Songs list shall be usable within 2 seconds.
- **E08-REQ-19 — Scrolling:** WHILE the Songs list scrolls with art, the frame rate shall stay at 55 frames per second or higher.
- **E08-REQ-20 — Search speed:** WHEN the listener stops typing in Search, results shall appear within 300 milliseconds.
- **E08-REQ-21 — Large lists:** The 500-playlist list and the 2,000-file folder shall open and scroll without stalls.
- **E08-REQ-22 — Memory over time:** WHILE music plays for 3 hours, memory shall not grow more than 10 percent beyond its level after the first 10 minutes.
- **E08-REQ-23 — Battery recorded:** The report shall record the battery drop over 1 hour of background playback.
- **E08-REQ-24 — Results recorded:** The performance report shall hold the device, iOS version and every measured number.
- **E08-REQ-25 — Missed target:** IF a target is missed, THEN the report shall name the screen and likely cause and a bug ticket shall exist before release.

## Invariants & Boundaries

- Binding invariants: `INV-6` (accessibility; scrolling and search must not need a workaround)
- Must not change: app behaviour; a missed target becomes a bug ticket, not a fix here.
- Out: the privacy and accessibility audit (story 1); the device pass (story 3).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-17 | Run the generator | 5,000 songs, 500 playlists, a 2,000-file folder exist | Script run |
| E08-REQ-18 | Cold launch on iPhone 12 | Songs list usable within 2 seconds | Instruments or timed launch |
| E08-REQ-19 | Scroll Songs with art | 55 frames per second or higher | Instruments |
| E08-REQ-20 | Type a query, stop | Results within 300 ms | Timed run |
| E08-REQ-21 | Open Playlists with 500 and the 2,000-file folder | No stalls | Manual on device |
| E08-REQ-22, 23 | Play 3 hours; play 1 hour in the background | Memory growth 10 percent or less; battery drop recorded | Instruments, device |
| E08-REQ-24, 25 | Open the report | Device, iOS and every number; each miss has a cause and a bug ticket | Document review |

Verify: Open the performance report and see the device, iOS version and a number for each target, each marked met or missed.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-release-readiness/epic-release-readiness.md, section Requirements
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (scale rails, AD-7)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section S7.3

## Notes

- hitl steps: the person runs the 3-hour and 1-hour sessions on the iPhone.
- Assumption: 55 frames per second and 10 percent memory growth are derived from the source docs; the user may tighten them.
- Check beyond criteria (risk medium): repeat the cold-start measurement after a reboot and after a force-quit.

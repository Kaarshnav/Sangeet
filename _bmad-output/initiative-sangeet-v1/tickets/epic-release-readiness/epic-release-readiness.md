---
tracker_id: ""
type: epic
title: "Quality and release readiness"
parent: "initiative-sangeet-v1"
covers: ["CAP-8"]
okrs: ["OKR-1", "OKR-2", "OKR-3"]
invariants: ["INV-1", "INV-6", "INV-7", "INV-8", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/branding/BRAND.md"]
after: ["epic-playlists", "epic-settings-about"]
refined: true
risk: medium
---

# Quality and release readiness

## Description

The v1 app is verified accessible, private, fast on a large library and tested on a real iPhone, with its mono icon and launch screen in place. Source stories: E7 (S7.1-S7.5), UX acceptance checklist, deferred items from epic 1; E8 deferred.

## Outcome

The v1 app is verified accessible, private, fast on a large library and tested on a real iPhone, with its mono icon and launch screen in place.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

Audit: privacy, accessibility and UX coverage

- **E08-REQ-01 — Zero requests (INV-1):** WHEN a Release build runs a full session of scan, browse, play, playlists and Settings under a network monitor, the monitor shall show no request.
- **E08-REQ-02 — Dependencies reviewed:** The audit report shall list every direct and transitive dependency and state that none contains networking, crash reporting or analytics code.
- **E08-REQ-03 — Release plist networking:** The Release Info.plist shall not allow local networking, while the Debug build may.
- **E08-REQ-04 — No dev server:** WHEN a Release build launches, it shall not connect to Metro or any dev server.
- **E08-REQ-05 — No unused permissions:** The Info.plist shall hold no permission text for a feature Sangeet does not use.
- **E08-REQ-06 — Privacy manifest:** The privacy manifest shall declare no data collection, so App Privacy can read "Data not collected".
- **E08-REQ-07 — Privacy text true:** The Settings privacy statement shall match the audit findings.
- **E08-REQ-08 — No Samsung assets (INV-8):** The app bundle and source shall hold no Samsung name, logo, icon or font.
- **E08-REQ-09 — VoiceOver:** Every control on every screen shall have a label and a logical reading order.
- **E08-REQ-10 — Dynamic Type:** At the largest Dynamic Type size on an iPhone 12-size screen, no control on any screen shall be clipped or hidden.
- **E08-REQ-11 — Contrast:** Light, Dark and System themes shall meet AA contrast for all text, including the dock tint and the Now Playing scrim.
- **E08-REQ-12 — Touch targets:** Every tappable control shall be at least 44 points wide and high.
- **E08-REQ-13 — Display settings:** WHEN Reduce Motion is on, Sangeet shall turn off the crossfade and pulse bars; Bold Text, Increase Contrast and Smart Invert shall not break any layout.
- **E08-REQ-14 — Not by colour alone:** The favourite, playing and unavailable states shall each show an icon or text as well as colour.
- **E08-REQ-15 — UX coverage:** A written checklist shall show every string and state in each EXPERIENCE.md as built or explicitly deferred (INV-9).
- **E08-REQ-16 — Failures raised:** IF an audit item fails, THEN the report shall list the item and screen and a bug ticket shall exist before release.

Performance at scale

- **E08-REQ-17 — Test library:** The repository shall hold a generator for a 5,000-song library, 500 playlists and a 2,000-file folder.
- **E08-REQ-18 — Cold start:** WHEN the app launches on an iPhone 12 with 5,000 songs, the Songs list shall be usable within 2 seconds.
- **E08-REQ-19 — Scrolling:** WHILE the Songs list scrolls with art, the frame rate shall stay at 55 frames per second or higher.
- **E08-REQ-20 — Search speed:** WHEN the listener stops typing in Search, results shall appear within 300 milliseconds.
- **E08-REQ-21 — Large lists:** The 500-playlist list and the 2,000-file folder shall open and scroll without stalls.
- **E08-REQ-22 — Memory over time:** WHILE music plays for 3 hours, memory shall not grow more than 10 percent beyond its level after the first 10 minutes.
- **E08-REQ-23 — Battery recorded:** The report shall record the battery drop over 1 hour of background playback.
- **E08-REQ-24 — Results recorded:** The performance report shall hold the device, iOS version and every measured number.
- **E08-REQ-25 — Missed target:** IF a target is missed, THEN the report shall name the screen and likely cause and a bug ticket shall exist before release.

Icon, launch screen and device test pass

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

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Offline, privacy, accessibility and UX-coverage audit | E08-REQ-01 to E08-REQ-16 | INV-1, INV-6, INV-8, INV-9 | — |
| **S2** | Performance with 5,000 songs on a real iPhone | E08-REQ-17 to E08-REQ-25 | INV-6 | — |
| **S3** | Icon, launch screen and the written device test pass | E08-REQ-26 to E08-REQ-36 | INV-7, INV-8 | OKR-1, OKR-2, OKR-3 |

## Done when

- With 5,000 songs, startup, scrolling and search meet the numbers above and results are recorded.
- No network requests are observed and the privacy text in Settings is true.
- A written device test pass covers background playback, interruptions, lock screen, rotation and a first-run user (OKR-1, OKR-2, OKR-3).
- Light, Dark and System pass AA contrast; large Dynamic Type clips nothing on the smallest screen.
- Every EXPERIENCE.md string and state is built or explicitly deferred.

## Boundaries

- Non-goal: App Store submission, signing, TestFlight, listing and pricing (E8, later).
- Non-goal: sample music for App Review; E8, later.
- Non-goal: dark or tinted app icon variants.

- Touch point: fixing a failed check is a bug ticket against the epic that owns the screen; this epic only finds and records.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S7.1 to S7.5
- ux — _bmad-output/ux/HANDOFF.md, sections Acceptance checklist and Global rules
- brand — _bmad-output/branding/BRAND.md
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-11, scale rails)
- plan — _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md, deferred item on local networking

## Notes

- Decision (2026-12-24): performance numbers are the user-delegated picks: Songs list usable within 2 seconds, search within 300 ms, 55 frames per second or higher, memory growth at most 10 percent over 3 hours.
- Decision (2026-12-24): the launch screen is a white screen with the centred mono pulse mark and no text, matching the app icon; no Sally design pass (user delegated the call). It stays white in Dark mode.
- Decision (2026-12-24): the Release local-networking plist key moves here from epic 1 (E08-REQ-03).
- Assumption: the 55 fps and 10 percent figures are derived from "about 60 fps" and "no memory growth" in the source docs; the user may tighten them.
- Assumption: a small and a large iPhone screen means an iPhone 12-class device plus any Pro Max-size device the user can borrow.

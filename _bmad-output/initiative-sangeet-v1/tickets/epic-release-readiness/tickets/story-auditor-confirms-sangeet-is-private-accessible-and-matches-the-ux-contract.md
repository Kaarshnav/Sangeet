---
id: 1
type: story
title: "Auditor confirms Sangeet is private, accessible and matches the UX contract"
parent: epic-release-readiness
covers: [E08-REQ-01, E08-REQ-02, E08-REQ-03, E08-REQ-04, E08-REQ-05, E08-REQ-06, E08-REQ-07, E08-REQ-08, E08-REQ-09, E08-REQ-10, E08-REQ-11, E08-REQ-12, E08-REQ-13, E08-REQ-14, E08-REQ-15, E08-REQ-16]
invariants: [INV-1, INV-6, INV-8, INV-9]
context: [_bmad-output/ux/HANDOFF.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
after: ["epic-playlists", "epic-settings-about"]
refined: true
hitl: true
risk: medium
---

# Auditor confirms Sangeet is private, accessible and matches the UX contract

## Description

An auditor checks a Release build for network use, dependencies, permissions and Samsung assets, and every screen for VoiceOver, Dynamic Type, contrast and UX-contract coverage. A person runs the network monitor and the VoiceOver and large-text passes on a device.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-6` (accessibility), `INV-8` (no Samsung assets), `INV-9` (UX contract)
- Must not change: screen behaviour; this story finds and records, and fixes go to bug tickets (except the Release plist key, E08-REQ-03, which this story changes).
- Out: performance numbers (story 2); the device pass and icon (story 3).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-01, 04 | Release build, full session, network monitor | Zero requests; no Metro connection | Manual on device with monitor |
| E08-REQ-02 | Dependency list including transitive | Report names each and finds no networking, crash or analytics code | Script plus document review |
| E08-REQ-03, 05, 06 | Open the Release Info.plist and privacy manifest | No local networking; no unused permission text; no data collected | File review, test of plist values |
| E08-REQ-07, 08 | Compare privacy text to findings; search bundle and source | Text true; no Samsung name, logo, icon or font | Review, script search |
| E08-REQ-09, 12, 14 | VoiceOver pass, tap-size check on every screen | Labels and order right; targets 44 pt or more; states not colour alone | Manual on device |
| E08-REQ-10, 13 | Largest Dynamic Type; Reduce Motion, Bold Text, Increase Contrast, Smart Invert | Nothing clipped; effects off; layout intact | Manual on device |
| E08-REQ-11 | Contrast check, Light, Dark, System | All text AA | Contrast tool |
| E08-REQ-15, 16 | Open the checklist and failure list | Every EXPERIENCE.md item built or deferred; each failure has a bug ticket | Document review |

Verify: Run a full Release session with a network monitor attached and see zero requests, then open the audit report and see each screen passed on VoiceOver, largest text and contrast.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-release-readiness/epic-release-readiness.md, section Requirements
- design — _bmad-output/ux/HANDOFF.md, section Acceptance checklist
- design — _bmad-output/branding/DESIGN.md
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-11)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S7.1 and S7.2
- plan — _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md, deferred item on local networking

## Notes

- hitl steps: the person attaches the network monitor and runs the VoiceOver and large-text passes.
- Check beyond criteria (risk medium): review the transitive dependency list again after the last dependency change before release.

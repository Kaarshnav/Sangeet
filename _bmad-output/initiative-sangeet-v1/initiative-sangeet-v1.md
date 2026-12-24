---
tracker_id: ""
type: initiative
title: "Sangeet v1: an offline-first iPhone music player"
okrs: []
sources:
  - "_bmad-output/sangeet-v1-docs/01-product-brief.md"
  - "_bmad-output/sangeet-v1-docs/02-requirements.md"
  - "_bmad-output/sangeet-v1-docs/03-technical-constraints-and-risks.md"
  - "_bmad-output/sangeet-v1-docs/04-epics-and-stories.md"
  - "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md"
  - "_bmad-output/ux/HANDOFF.md"
companions:
  - "_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md"
  - "_bmad-output/branding/DESIGN.md"
  - "_bmad-output/branding/BRAND.md"
  - "_bmad-output/ux/DESIGN-README.md"
risk: high
---

# Sangeet v1: an offline-first iPhone music player

## Description

Sangeet plays MP3, M4A and FLAC files the listener copies into its own folder, on iPhone 12 and up, with no network, ads or accounts. Bare React Native, TypeScript, iOS only; layout inspired by Samsung Music. Scope, UX and architecture are settled in the linked sources and companions.

## Outcome

Listeners who own local music files browse, play and organise it offline on iPhone, with playback surviving screen lock, app switching and restart.

## OKRs

The brief's success measures are proposals, not agreed targets (see Notes).

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | New user copies 100 MP3s and plays one | none | not set | within 2 minutes, no help | not set | first-run test with a new user | CAP-2, CAP-8 |
| OKR-2 | Playback continues with screen locked and after app switch | none | not set | always | not set | device test pass | CAP-1, CAP-4, CAP-8 |
| OKR-3 | Playlists, favourites and recents survive restart and update | none | not set | always | not set | restart and update test | CAP-5, CAP-6 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Foundation and risk spikes | epic-foundation-spikes | — |
| CAP-2 | Library scan and first run | epic-library-scan-first-run | — |
| CAP-3 | Browse and find music | epic-browse-find-music | — |
| CAP-4 | Play music | epic-play-music | — |
| CAP-5 | Playlists | epic-playlists | — |
| CAP-6 | Favourites and recently played | epic-playlists | — |
| CAP-7 | Settings and About | epic-settings-about | — |
| CAP-8 | Quality and release readiness | epic-release-readiness | — |

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-3 — Paused on launch:** Sangeet shall not start playback by itself on launch or session restore.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Done when

- A new user passes the first-run check in OKR-1 on a real iPhone 12-class device.
- Locked-screen and app-switch playback pass on a real device (OKR-2).
- Restart and update keep playlists, favourites and recents (OKR-3).
- Every EXPERIENCE.md string and state is built or explicitly deferred (INV-9), and INV-1 to INV-8 hold on all screens.

## Boundaries

- Non-goal: Android, iPad, cloud sync, streaming, accounts, Apple Music library access.
- Non-goal: equalizer, sorting, genres, sleep timer, gapless (v2 or could).
- Non-goal: App Store release, pricing, competitor check (E8, later).
- Non-goal: formats iOS cannot play natively (OGG, WMA, Opus).

## References

- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/HANDOFF.md, sections Global rules and Screen inventory
- requirements — _bmad-output/sangeet-v1-docs/02-requirements.md
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md

## Notes

- Decision (2026-12-23): 8 epics in this build order; E3 and E4 merged; Home in the browse epic; landscape for other screens uses wider rows and a compact bottom dock; sorting and equalizer are v2.
- Assumption: OKR targets come from the brief's unconfirmed success measures; Passable and Excellent bands are unset.
- Decision (2026-12-24): epic-favourites-recents merged into epic-playlists ("Playlists, favourites and recents"); CAP-5 and CAP-6 both owned there. Epics 1, 5, 7 and 8 refined with stories 2026-12-24.
- Decision (2026-12-24): the launch screen is a white screen with the centred mono pulse mark and no text (owner: epic-release-readiness story 3); no Sally pass.
- Decision (2026-12-24): OKR Passable and Excellent bands stay unset; OKR-1 "within 2 minutes", OKR-2 and OKR-3 "always" are the only targets.
- Open question: Search results grouped by songs, albums and artists are not designed; v1 shows one list.
- Decision (2026-12-24): Sangeet never deletes or overwrites music files on its own; Replace on import is an explicit choice, never the default (see epic-library-scan-first-run, E02-REQ-45 and E02-REQ-46). iOS still removes the app folder if the app itself is deleted; user accepted this on 2026-12-24, music stays in Documents and the Settings note (E07-REQ-12) warns about it.

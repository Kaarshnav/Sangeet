---
tracker_id: ""
type: epic
title: "Settings and About"
parent: "initiative-sangeet-v1"
covers: ["CAP-7"]
okrs: []
invariants: ["INV-1", "INV-6", "INV-8", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/ux/favourites-recents-settings/EXPERIENCE.md"]
after: ["epic-browse-find-music"]
refined: true
risk: low
---

# Settings and About

## Description

A listener opens Settings from any screen to rescan, find the Files folder, change theme and read privacy and help text. Source stories: New (HANDOFF items 2 to 4), S7.6, S7.7, UX favourites-recents-settings; carries S1.2 help text.

## Outcome

A listener opens Settings from any screen to rescan, find the Files folder, change theme and read privacy and help text.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

- **E07-REQ-01 — Gear everywhere:** Every screen except Now Playing, the queue and Settings shall show a Settings gear in its top bar that opens Settings.
- **E07-REQ-02 — Settings top bar:** Settings shall show a back chevron that returns to the previous screen, the title "Settings" and a Home button that opens Home.
- **E07-REQ-03 — Settings header:** Settings shall show the Sangeet mark, the name, the tagline "Every beat, offline." and the app version.
- **E07-REQ-04 — Open folder:** WHEN the listener taps Open Sangeet folder in Files, Sangeet shall open Files at the Sangeet folder.
- **E07-REQ-05 — Open folder fallback:** IF iOS cannot open Files at the folder, THEN Sangeet shall show the fallback text of the empty state.
- **E07-REQ-06 — Rescan:** WHEN the listener taps Rescan library, Sangeet shall scan the folder and keep any playing song playing.
- **E07-REQ-07 — Supported formats:** WHEN the listener taps Supported formats, Sangeet shall show "MP3, M4A and FLAC. Not supported: OGG, WMA, Opus."
- **E07-REQ-08 — Theme picker:** WHEN the listener taps Theme, Sangeet shall open a sheet with Light, Dark and System and the note "System follows your iPhone’s Light or Dark setting."
- **E07-REQ-09 — Theme saved:** WHEN the listener picks a theme, Sangeet shall apply it at once and keep it after a restart, with System as the default.
- **E07-REQ-10 — Privacy statement:** Settings shall show "Private by design. No accounts, no ads, no tracking, and no internet use. Your music never leaves your iPhone."
- **E07-REQ-11 — Renamed or moved help:** WHEN the listener opens the Help row, Sangeet shall show "If you rename or move a song in the Files app, Sangeet treats it as a new song. Its playlist spots and favourite are not carried over, and the old entry shows as Unavailable until you remove it."
- **E07-REQ-12 — Deleting the app:** WHEN the listener opens the deleting-Sangeet help row, Sangeet shall show "If you delete Sangeet, the music files in its folder are deleted too. Keep your originals elsewhere."
- **E07-REQ-13 — Top-bar ⋯ menu:** The ⋯ menu on every main screen shall offer Rescan library and Open Sangeet folder in Files.
- **E07-REQ-14 — No equalizer entry:** Settings and every top bar shall not show an equalizer entry.
- **E07-REQ-15 — Settings VoiceOver:** Each Settings row shall read as a button with its value, such as "Theme, System", and wrap at large Dynamic Type sizes.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Settings reachable from every screen, with rescan, Files folder, theme, formats, privacy and help | E07-REQ-01 to E07-REQ-15 | INV-1, INV-6, INV-8, INV-9 | — |

## Done when

- Settings is reachable from every screen except Now Playing, the queue and Settings itself.
- Rescan, supported formats, theme, privacy statement, renamed-or-moved-file help and the delete-the-app note are present with the exact strings.
- The theme choice applies at once and survives a restart.

## Boundaries

- Non-goal: equalizer entry (hidden in v1).
- Non-goal: Reset app data; not in the UX contract.
- Non-goal: sorting or any playback setting.

- Touch point: the theme engine and saved choice — owner: epic-browse-find-music (E03-REQ-08, E03-REQ-09); this epic adds the picker.
- Touch point: the scan and the Files button — owner: epic-library-scan-first-run; this epic reuses them.
- Touch point: the Playlists ⋯ menu entry New playlist — owner: epic-playlists (E05-REQ-04).

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S7.6 and S7.7
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- ux — _bmad-output/ux/favourites-recents-settings/EXPERIENCE.md#settings
- ux — _bmad-output/ux/library/EXPERIENCE.md#topbar

## Notes

- Decision (2026-12-24): a Help row carries the delete-the-app note from S7.6 (user delegated the call); the UX contract did not place it.
- Assumption: the delete-the-app wording in E07-REQ-12 is the PO's draft copy, written in the brand voice, and needs the user's eye before build.
- Assumption: the app version string comes from the app's own version, starting at "Version 1.0".
- Assumption: Rescan shows the existing "Scanning your music…" banner from the Browse epic.

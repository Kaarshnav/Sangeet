---
id: 1
type: story
title: "Listener opens Settings and manages the app"
parent: epic-settings-about
covers: [E07-REQ-01, E07-REQ-02, E07-REQ-03, E07-REQ-04, E07-REQ-05, E07-REQ-06, E07-REQ-07, E07-REQ-08, E07-REQ-09, E07-REQ-10, E07-REQ-11, E07-REQ-12, E07-REQ-13, E07-REQ-14, E07-REQ-15]
invariants: [INV-1, INV-6, INV-8, INV-9]
context: [_bmad-output/ux/favourites-recents-settings/EXPERIENCE.md, _bmad-output/ux/library/EXPERIENCE.md, _bmad-output/ux/empty-state/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
after: ["epic-browse-find-music"]
refined: true
hitl: false
risk: low
---

# Listener opens Settings and manages the app

## Description

A listener opens Settings from any screen, rescans the library, opens the Sangeet folder in Files, picks a theme and reads the formats, privacy and help text.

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-6` (accessibility), `INV-8` (no Samsung assets), `INV-9` (UX contract)
- Must not change: the theme engine and scan from earlier epics; Now Playing and the queue stay without a gear.
- Out: equalizer entry, Reset app data.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E07-REQ-01, 02 | Open Settings from Home, a detail screen, Favourites; check Now Playing and queue | Gear on all but the excluded screens; back and Home work | Component test |
| E07-REQ-03, 07, 10, 11, 12 | Open Settings and each sheet | Header and exact strings | Component test with string snapshot |
| E07-REQ-04, 05 | Tap Open folder; simulate Files unable to open | Files opens at the folder, or the fallback text shows | Device check; unit test of the fallback |
| E07-REQ-06 | Tap Rescan while a song plays | Scan runs, audio continues | Simulator check |
| E07-REQ-08, 09 | Pick Dark, restart; pick System | Applied at once, kept after restart, default System | Component test, simulator check |
| E07-REQ-13, 14 | Open ⋯ on Home, Library, Playlists, Search | Rescan and Open folder offered; no equalizer anywhere | Component test |
| E07-REQ-15 | VoiceOver and largest Dynamic Type on Settings | "Theme, System" read; rows wrap | Manual check |

Verify: Open Settings from the Albums tab, switch to Dark, rescan while a song plays, open the Help sheets, force-quit and reopen; the theme is still Dark and the song kept playing during the rescan.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-settings-about/epic-settings-about.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/favourites-recents-settings/EXPERIENCE.md#settings
- design — _bmad-output/ux/library/EXPERIENCE.md#topbar
- design — _bmad-output/ux/empty-state/EXPERIENCE.md
- design — _bmad-output/ux/favourites-recents-settings/mockups/favourites-recents-settings.html
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S7.6 and S7.7

## Notes

- Assumption: E07-REQ-12 wording is draft copy needing the user's eye before build.
- Assumption: version string comes from the app version, "Version 1.0".

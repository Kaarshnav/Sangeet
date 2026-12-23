---
name: Sangeet Favourites, Recently Played and Settings
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Favourites, Recently Played and Settings: EXPERIENCE

Stories S6.1 to S6.3, S7.2, S1.2 help text. Inherits [DESIGN.md](../../branding/DESIGN.md), the [library dock](../library/EXPERIENCE.md#dock) and the [playlist detail](../playlist-detail/EXPERIENCE.md) layout; this file wins over [mockups/favourites-recents-settings.html](mockups/favourites-recents-settings.html).

## Favourites
<a id="favourites"></a>
Opens from Playlists. Same layout as playlist detail: red-gradient heart cover, "N songs" (unavailable excluded, "K unavailable" shown separately), Play, Shuffle, rows. Top-bar ⋯: Play next, Add all to queue, Add all to playlist (gear and ⋯ sit together on the top-right like every other screen). Row ⋯: Play next, Add to queue, Add to playlist, Remove from Favourites. Unavailable favourites show as greyed "Unavailable" rows like playlists (tap: "File not found. It may have been deleted or renamed." and Remove); an unavailable song cannot be newly favourited. Empty: "No favourites yet" / "Tap the ♡ on any song to keep it here." No Edit or reorder (order is newest first).

## Recently played
<a id="recents"></a>
Opens from Playlists. Newest first, no duplicates, up to 100 songs, a song counts after 5 seconds of playback. Header ⋯: **Clear history** with confirm "This only clears the list. Your songs, playlists and favourites are not affected." Row ⋯: Play next, Add to queue, Add to playlist, Remove from history. Songs that become unavailable disappear from it. Empty: "Nothing played yet" / "Songs you play will show up here." Footer: "Newest first. Keeps your last 100 songs."

## Settings and About
<a id="settings"></a>
Opens from the gear in the top bar of every screen except Now Playing, the queue and Settings itself (main screens, detail screens, Favourites, Recently played), next to the equalizer icon (hidden in v1). Top bar: **back chevron** on the left (returns to the screen the user came from), title "Settings" in the center, **Home button** on the right (jumps straight to Home). Sangeet mark, name, tagline, "Version 1.0". Grouped lists:
| Group | Items |
|---|---|
| Your music | Open Sangeet folder in Files; Rescan library; Supported formats (sheet: "MP3, M4A and FLAC. Not supported: OGG, WMA, Opus.") |
| Appearance | Theme: opens a sheet with **Light, Dark, System** (default System, follows the iPhone setting; sheet note: "System follows your iPhone’s Light or Dark setting."). The choice applies immediately and is remembered. Decided by user; extends FR-52 (system only) |
| Privacy | "Private by design. No accounts, no ads, no tracking, and no internet use. Your music never leaves your iPhone." |
| Help | Renamed or moved files (sheet: "If you rename or move a song in the Files app, Sangeet treats it as a new song. Its playlist spots and favourite are not carried over, and the old entry shows as Unavailable until you remove it.") |

## Accessibility
Same list rules as playlist detail; settings rows are buttons with their value read aloud ("Theme, System"); Dynamic Type wraps rows; the destructive Clear history uses the AA-contrast red.

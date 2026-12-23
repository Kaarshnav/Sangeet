---
title: "Sangeet UX Handoff"
status: final
updated: "2026-12-23"
audience: product owner (Sofia), developers and build agents (Amelia, bmad-build)
---

# Sangeet UX Handoff

Everything a builder needs to implement the Sangeet v1 UI without the design conversation. Sangeet is an offline-first iPhone music player (bare React Native, TypeScript, iOS only, iPhone 12 and up) whose layout is inspired by Samsung Music (no Samsung assets).

## How to read this
0. See what the UI looks like first: [DESIGN-README.md](DESIGN-README.md) (screenshots of every screen).
1. Read the design system: [branding/DESIGN.md](../branding/DESIGN.md) (tokens) and [branding/BRAND.md](../branding/BRAND.md) (logo, voice).
2. For each screen, read its `EXPERIENCE.md` (the contract). The HTML mockup beside it shows behavior; **the EXPERIENCE.md wins on any conflict**.
3. The product docs stay the source of truth for scope: [sangeet-v1-docs/](../sangeet-v1-docs/).
4. `design_system` is already set to `branding/DESIGN.md` in `_bmad/config.toml`.

## Screen inventory
| Screen | Contract | Mockup | Stories |
|---|---|---|---|
| Now Playing (full screen) | [now-playing/EXPERIENCE.md](now-playing/EXPERIENCE.md) | [now-playing.html](now-playing/mockups/now-playing.html) | S3.1, S3.6, S3.9, S3.8, S4.1 to S4.3, S6.1 |
| Empty state | [empty-state/EXPERIENCE.md](empty-state/EXPERIENCE.md) | [empty-state.html](empty-state/mockups/empty-state.html) | S1.4 |
| Home, Library tabs, dock, mini-player, Search | [library/EXPERIENCE.md](library/EXPERIENCE.md) | [library.html](library/mockups/library.html) | S2.1 to S2.6, S3.5, S6.3 |
| Playlist detail | [playlist-detail/EXPERIENCE.md](playlist-detail/EXPERIENCE.md) | [playlist-detail.html](playlist-detail/mockups/playlist-detail.html) | S5.1, S5.3 to S5.5 |
| Album and artist detail | [album-artist-detail/EXPERIENCE.md](album-artist-detail/EXPERIENCE.md) | [album-artist-detail.html](album-artist-detail/mockups/album-artist-detail.html) | S2.3, S2.4 |
| Queue | [queue/EXPERIENCE.md](queue/EXPERIENCE.md) | [queue.html](queue/mockups/queue.html) | S4.4 |
| Favourites, Recently played, Settings | [favourites-recents-settings/EXPERIENCE.md](favourites-recents-settings/EXPERIENCE.md) | [favourites-recents-settings.html](favourites-recents-settings/mockups/favourites-recents-settings.html) | S6.2, S6.3, S7.2, S1.2 help text |
| Pickers and import (add to playlist, new playlist, add songs, Open in / AirDrop) | [pickers-and-import/EXPERIENCE.md](pickers-and-import/EXPERIENCE.md) | [pickers-and-import.html](pickers-and-import/mockups/pickers-and-import.html) | S5.1, S5.2, S1.5 |
| Brand book and logo | [branding/brand-identity-sangeet.html](../branding/brand-identity-sangeet.html), [branding/logos/](../branding/logos/) | | S7.5 |

Exploration only (not specs): `library/mockups/library-variants.html`, `branding/.working/`.

## Global rules (apply to every screen)
- **Navigation:** floating dock with four tabs: Home, Library, Playlists, Search. Library has a segmented control: Songs, Albums, Artists, Folders. Active tab is a filled saffron pill.
- **Dock:** one floating container, a slightly darker shade of the screen color (lighter in dark mode). Top: now-playing card (hidden when no song is loaded), then a visible gap, then the tabs. Not shown on the empty state, Now Playing or the queue.
- **Top bar:** left is Sangeet mark (Home) or Home button (other main screens) or a back chevron (detail screens); right is equalizer icon (**hidden in v1**), Settings gear, and ⋯ menu. Settings is reachable from every screen except Now Playing, the queue and Settings itself. Settings has a back chevron (left) and a Home button (right).
- **Theme:** Light, Dark or System (default System), chosen in Settings, applied immediately, remembered.
- **Adaptive backdrop:** Now Playing and the queue use a blurred cover plus a dominant-color wash, crossfade 400 ms, scrim so text meets AA contrast; fixed saffron accent. Rules in [DESIGN.md](../branding/DESIGN.md).
- **Current song marking:** pulse bars before the title and a saffron title; bars stop when paused.
- **Unavailable files:** greyed, red "Unavailable" label, skipped in playback, never counted in song counts and durations (shown as a separate "K unavailable" line).
- **Copy:** plain, warm, short (see the voice table in [BRAND.md](../branding/BRAND.md)). Use the exact strings in each EXPERIENCE.md.
- **Accessibility:** AA contrast, VoiceOver labels and actions (including "Skip forward/back 30 seconds"), Dynamic Type everywhere, Reduce Motion disables the crossfade and pulse animation, touch targets at least 44pt.
- **Orientation:** portrait and landscape; rotation never interrupts audio. **Landscape layouts are specified only for Now Playing.** For all other screens use the same content with wider rows and a compact bottom dock. [DEFAULT: the user has not chosen between a bottom dock and a left rail.]

## Decisions made during design
| Topic | Decision |
|---|---|
| Logo | Pulse line ending in a bindu dot, sharp heartbeat variant (R1), bold line (9.5 on a 100 grid), mono. No custom wordmark lockup. |
| App icon | Mono: black pulse on white. One icon for every theme (no dark or tinted variants). |
| Tagline | "Every beat, offline." |
| Accent | Saffron: brand `#E8452C` for logo and large fills only; interactive `#C93A22` (light), `#FF8264` (dark). |
| Fonts | iOS system font (SF Pro) plus Noto Sans Devanagari for Hindi. |
| Equalizer | v2. The top-bar slot is designed; ship the icon hidden in v1. |
| Sorting | v2 (no sort menus in v1). Songs ordered by title. |
| Previous button | Within 3 seconds goes to the previous track; after 3 seconds restarts the track. |
| End of queue, repeat off | Stays paused on the last track. |
| Add to queue | Goes to the end of "Playing next" (user-added songs). Tapping a song in a list replaces the queue. |
| Duplicates | Same song once per playlist ("Already in this playlist"); duplicate imported files default to Keep both; never overwrite silently. |
| Compilations | Album artist "Various artists"; each track shows its own artist. |
| Home | "Continue listening" card plus the dock card may both show the current song. |
| Counts | Playlist and Favourites counts exclude unavailable songs. |
| Recently played | Newest first, no duplicates, 100 songs, counts after 5 seconds, Clear history available. |

## New or changed stories for the product owner
The designs go beyond the current epics in these places. Please add or amend stories before building:
1. **Home screen** with Continue listening, Recently played carousel, library chips (new; belongs with S2.1).
2. **Settings and About** (new): open Sangeet folder in Files, Rescan library, Supported formats, Theme (Light, Dark, System), Privacy statement, Help for renamed or moved files.
3. **Theme choice** (changes S2.1 and FR-52: system-only becomes Light, Dark, System).
4. **Top-bar gear and ⋯ menus** on all screens, including menu contents (new).
5. **Adaptive artwork backdrop** and color extraction for Now Playing and queue (new, part of S3.6).
6. **Add songs picker** and **Add to playlist / New playlist sheets** (extend S5.2).
7. **Import sheet** for Open in / AirDrop with duplicate and unsupported-file handling (extend S1.5).
8. **Sorting** (S2.7) moves to v2.
9. **Mono app icon, launch screen** per [branding/BRAND.md](../branding/BRAND.md) (S7.5). Launch screen is not yet designed.

## Build notes
- Artwork-driven colors: extract a dominant color per cover, clamp lightness, cache per track, pick light or dark text by measured luminance.
- Glass panels: native blur (iOS UIVisualEffectView) over the blurred cover; check performance on iPhone 12.
- Icons: prefer SF Symbols (shuffle, repeat, backward.end, forward.end, play.fill, pause.fill, heart) over the mockup SVGs; match the weights shown.
- The lock screen and Control Center are iOS-owned: supply title, artist, cover, progress and commands only. The 30-second long-press works inside the app only.
- "Open Files app at the Sangeet folder" may not be possible; the fallback text is specified in [empty-state/EXPERIENCE.md](empty-state/EXPERIENCE.md). Verify in the build.
- Album-artist tag handling for compilations: verify in the build.

## Not designed yet
- Landscape layouts beyond Now Playing (default above applies).
- Launch screen and splash.
- Search results grouped by songs, albums and artists (v1 shows one list).
- Sleep timer (Could), gapless (Could), genres (Could).
- A final outlined logo file for store submission (the mark is a clean vector; no text is in it).

## Acceptance checklist (UX)
- Every string, state and edge case in each EXPERIENCE.md is implemented or explicitly deferred.
- Light, Dark and System themes pass AA contrast on all text.
- Large Dynamic Type sizes do not clip or hide controls on the smallest supported screen.
- Rotating during playback keeps audio and position.
- The mini-player card and the Now Playing screen always show the same state.
- No network requests; the privacy text in Settings is true.

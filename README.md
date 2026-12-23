# Sangeet

An offline-first music player for iPhone. It plays MP3, M4A and FLAC files you copy into the app's own storage. There are no ads, no accounts, no cloud and no internet access.

The layout borrows its structure from Samsung Music (tabbed library, persistent now-playing card, full-screen player) with a clean, calm look in the style of Apple Music. Light, Dark and System themes.

> **Status:** planning and design are complete. No app code exists yet. Implementation starts with the Epic 0 spikes.

## What the UI looks like

See [_bmad-output/ux/DESIGN-README.md](_bmad-output/ux/DESIGN-README.md) for screenshots of every screen: empty state, home and floating dock, library, now playing, queue, playlists, album and artist, favourites, recents, settings, and the add-to-playlist and import sheets.

## v1 scope

- iOS only, iPhone 12 and newer, portrait and landscape
- Library from the app's `Documents` folder (visible in Files under *On My iPhone → Sangeet*)
- Playlists, favourites, recently played, shuffle, speed adjustment
- Background playback, lock-screen controls, session restore
- An empty state that explains how to add music

Out of scope for v1: Android, cloud sync, streaming, accounts, ads, Apple Music library access, OGG/WMA/Opus, and the equalizer (planned for v2; the audio layer is built so it can be added).

## Tech stack (provisional)

Bare React Native CLI with TypeScript (strict), no Expo. react-native-track-player for playback, SQLite (op-sqlite) for the library, MMKV for settings, React Navigation, Reanimated, FlashList and Zustand. A native Swift module wraps TagLib for reading tags. Playback sits behind a `PlayerEngine` port so the engine can be swapped later.

Choices stay provisional until spikes S0.3 (playback) and S0.4 (tags and scan) report. Details: [architecture spine](_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md).

## Project documents

| Area | Where |
|---|---|
| Product brief | [01-product-brief.md](_bmad-output/sangeet-v1-docs/01-product-brief.md) |
| Requirements | [02-requirements.md](_bmad-output/sangeet-v1-docs/02-requirements.md) |
| Technical constraints and risks | [03-technical-constraints-and-risks.md](_bmad-output/sangeet-v1-docs/03-technical-constraints-and-risks.md) |
| Epics and stories | [04-epics-and-stories.md](_bmad-output/sangeet-v1-docs/04-epics-and-stories.md) |
| Story edge cases | [05-story-edge-cases.md](_bmad-output/sangeet-v1-docs/05-story-edge-cases.md) |
| Architecture | [arch-spine-sangeet.md](_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md) |
| Brand and design tokens | [BRAND.md](_bmad-output/branding/BRAND.md), [DESIGN.md](_bmad-output/branding/DESIGN.md) |
| UX specs and mockups | [_bmad-output/ux/](_bmad-output/ux/) (start with [HANDOFF.md](_bmad-output/ux/HANDOFF.md)) |

Each screen folder under `_bmad-output/ux/` has an `EXPERIENCE.md` (behavior, copy, edge cases) and an interactive HTML mockup.

## Roadmap

1. ~~Analyst: product brief, requirements, constraints~~
2. ~~Architect: architecture spine~~
3. ~~UI and brand: identity, logo, design tokens~~
4. ~~UX: screen specs and mockups~~
5. Spikes (Epic 0): scaffold, playback, tags and scan
6. Build v1 epic by epic
7. v2: equalizer

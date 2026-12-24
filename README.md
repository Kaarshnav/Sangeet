# Sangeet

An offline-first music player for iPhone. It plays MP3, M4A and FLAC files you copy into the app's own storage. There are no ads, no accounts, no cloud and no internet access.

The layout borrows its structure from Samsung Music (tabbed library, persistent now-playing card, full-screen player) with a clean, calm look in the style of Apple Music. Light, Dark and System themes.

> **Status:** planning and design are complete. Epic 1 (foundation and spikes) is built: the app scaffold, Files visibility, the database layer and a debug-only spike harness exist. The device results for spikes S0.3 and S0.4 are still pending (see [docs](docs/)). There are no finished screens yet.

## What the UI looks like

Static renders of the interactive mockups. The full set, with specs, is in [_bmad-output/ux/DESIGN-README.md](_bmad-output/ux/DESIGN-README.md).

### Brand
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/app-icon.png" width="260"><br><sub>App icon</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/brand-book.png" width="260"><br><sub>Brand book</sub></td></tr></table>

### Home and floating dock
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/home.png" width="230"><br><sub>Home</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/home-dark.png" width="230"><br><sub>Home, dark</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/empty-state.png" width="230"><br><sub>First run</sub></td></tr></table>

### Library
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/library-songs.png" width="175"><br><sub>Songs</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/library-albums.png" width="175"><br><sub>Albums</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/playlists.png" width="175"><br><sub>Playlists</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/search.png" width="175"><br><sub>Search</sub></td></tr></table>

### Now Playing and queue
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/now-playing-playing.png" width="230"><br><sub>Playing</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/now-playing-no-artwork.png" width="230"><br><sub>No artwork</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/queue.png" width="230"><br><sub>Queue</sub></td></tr></table>

### Playlists, albums and artists
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/playlist-detail.png" width="230"><br><sub>Playlist</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/album-detail.png" width="230"><br><sub>Album</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/artist-detail.png" width="230"><br><sub>Artist</sub></td></tr></table>

### Favourites, recents, settings and sheets
<table><tr><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/favourites.png" width="175"><br><sub>Favourites</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/recently-played.png" width="175"><br><sub>Recently played</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/settings.png" width="175"><br><sub>Settings</sub></td><td align="center" valign="top"><img src="_bmad-output/ux/screenshots/add-to-playlist.png" width="175"><br><sub>Add to playlist</sub></td></tr></table>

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

## Build and run

Requirements (the project does not build without them):

| Tool | Version | If missing |
|---|---|---|
| Xcode | Recent release; built here with 27.3 | Install from the Mac App Store, open it once, then run `sudo xcodebuild -runFirstLaunch` |
| Node.js | 22.13 or newer; pinned in `.tool-versions` as 22.23.4 | `asdf install` (reads `.tool-versions`) or install from nodejs.org |
| Ruby and Bundler | 3.4.3 in `.tool-versions` (any Ruby 3.x works) | `asdf install`, then `gem install bundler` |
| CocoaPods | installed by Bundler from the `Gemfile` | `bundle install` (do not use a global `pod`) |
| Watchman | optional but recommended | `brew install watchman` |

Steps from a fresh clone:

```sh
npm install
bundle install
bundle exec pod install --project-directory=ios   # first run downloads TagLib 2.3.2 from GitHub and takes a few minutes
npm run ios                                        # Debug build on the Simulator
```

Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`.
Command-line build: `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build`.

### Running on an iPhone

Open `ios/Sangeet.xcworkspace` in Xcode, select the Sangeet target, set your own Team under Signing, and run on the connected iPhone. The bundle id is `com.rajneesh.sangeet`; change it only if that id is not available to your Apple account.

### Pinned versions

React Native 0.89.1, React 19.3.0, TypeScript 6.0.3 (the version the RN 0.89 template supports; the architecture spine listed 7.1.2 as the registry's latest, which the template does not use), react-native-track-player 4.1.2, @op-engineering/op-sqlite 19.0.8, TagLib 2.3.2 (local podspec, pinned by commit `deadc2990767dfbda0701e0ab35fdeea653db08f`, built with the system zlib). Dependencies are exact; upgrade deliberately, not by accident. Every new dependency is checked for networking code first (AD-11).

iOS deployment target: 15.1 (React Native 0.89's minimum). iPhone 12 shipped with iOS 14 and can run iOS 15 and later, so it is covered. [Verify on a physical iPhone 12-class device.]

### Files app folder (testers)

The app declares `UIFileSharingEnabled` and `LSSupportsOpeningDocumentsInPlace` in `Info.plist` (Debug and Release share one plist). Your music goes in Files under **On My iPhone, Sangeet**.

- The folder may not appear until the app has been launched once, and may only appear when it is not empty. The app writes a small text file on first launch so the folder shows up. [Verify on device]
- Deleting the app deletes everything in this folder. Keep a copy of your music elsewhere.

### Spike harness (debug only)

Debug builds open a harness instead of a real UI, with three tabs: Playback (S0.3), Tags and scan (S0.4) and Database (S0.5). Release builds show only a placeholder and contain none of the spike code. To run the spikes, copy test audio into the Sangeet folder in Files, launch a Debug build on a physical iPhone, and record the results in [docs/spike-s0-3-playback.md](docs/spike-s0-3-playback.md) and [docs/spike-s0-4-tags-scan.md](docs/spike-s0-4-tags-scan.md). Both reports read "pending" until that is done.

#### Generate the test set

The 1,000-file set needs `ffmpeg` (macOS: `brew install ffmpeg`); the script stops with a clear message if it is missing.

```
node scripts/generate-test-set.mjs --out <dir>
```

It writes 1,000 mixed MP3/M4A/FLAC files in subfolders plus an `Edge` folder (zero-byte, corrupt, truncated, 10 MB art, corrupt art, duplicate), plus a `Tags` folder of tag variants (ID3v1, ID3v2.4, Latin-1, UTF-16, duration mismatch). Copy the contents into the Sangeet folder in Files. The Tags and scan tab then runs a cold and a warm art scan; the Playback tab shows the pitch algorithm in use.

#### Generate the fuzz set

```
node scripts/generate-fuzz-set.mjs --out <dir>
```

Needs ffmpeg, or pass `--mp3`, `--m4a` and `--flac` sample files. It writes 50 damaged files plus `compressed-frame.mp3`. Scan the set on an iPhone in Debug and Release. Expected: no crash, and every file TagLib cannot read is listed as skipped.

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

## Licence

Sangeet uses TagLib, which is dual-licensed under LGPL-2.1 and MPL-1.1. We use it under the Mozilla Public License 1.1 (MPL-1.1): file-level copyleft, and static linking on iOS is awkward under LGPL. See `NOTICE`.

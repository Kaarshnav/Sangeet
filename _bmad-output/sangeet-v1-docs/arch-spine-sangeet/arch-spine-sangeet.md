---
title: "Sangeet v1 — Architecture Spine"
template: arch-spine
label: "Architecture Spine"
version: 1.0.0
category: delivery
status: final
created: "2026-12-23"
updated: "2026-12-23"
sources:
  - ../01-product-brief.md
  - ../02-requirements.md
  - ../03-technical-constraints-and-risks.md
  - ../04-epics-and-stories.md
  - ../05-story-edge-cases.md
---

# Sangeet v1 — Architecture Spine

Lean spine for one small standalone app: an offline-first iPhone music player on bare React Native and TypeScript. It fixes only what two builders could get incompatibly wrong. Lower-level choices are deferred (see the last sections).

Status of evidence: nothing here has run on a device yet. Library choices are **provisional** until spikes S0.3 and S0.4 report. Version numbers come from the npm registry on 2026-12-23. Platform behaviour is from memory unless tagged otherwise.

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Capability map](#capability-map)
- [Findings, known issues and handoff](#findings-known-issues-and-handoff)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)

## Context and inherited invariants

There is no parent architecture and no codebase yet. This is greenfield. The source documents already fix these constraints:

| Handle | Source | Constraint |
|---|---|---|
| Fixed stack | [constraints §1](../03-technical-constraints-and-risks.md) | iOS only, iPhone 12 and newer, bare React Native CLI, TypeScript strict, no Expo |
| Offline only | NFR-01 in [requirements](../02-requirements.md) | No network access, no ad or analytics SDKs, no data collected |
| Relative paths | NFR-05 | Persist paths relative to `Documents`, never absolute |
| On-device database | NFR-06 | SQLite recommended, confirmed here (AD-2) |
| Non-blocking scan | NFR-04 | 1,000-track scan must not block the UI. Cached rows show at once |
| Swappable engine | D8 and R9 in [stories](../04-epics-and-stories.md) | Playback sits behind one internal interface so v2 can add an equalizer |
| Decided behaviour | D1 to D10 | Unavailable playlist entries, rename equals new track, no duplicate in a playlist, portrait and landscape, recents rule, speed range, session restore, 30-second long press |

No numeric `Passable` or `Good` targets exist. The nearest bounds are NFR-04 (1,000 tracks) and S7.3 (5,000 tracks stay responsive). Exact timings, such as cold start on iPhone 12 with 5,000 tracks, are not agreed. S0.4 and S7.3 record real measurements first, and the team sets targets from them.

## Design paradigm and boundaries

**Paradigm:** layered, with plain-TypeScript domain services in the middle and native adapters at the edge. There are no microservices and no backend. The "services" are modules in one app process.

```mermaid
flowchart TD
  UI[UI: screens, navigation, mini and full player] --> ST[Hooks and Zustand stores: transient UI state]
  ST --> DS[Domain services: Library, Playback, Playlist, Favourites, Recents, Session]
  DS --> PE[PlayerEngine port]
  DS --> TR[TagReader port]
  DS --> FS[FileSystem port]
  DS --> RP[Repositories port]
  PE --> RNTP[Adapter: react-native-track-player, v1 provisional]
  PE -.v2.-> AVE[Adapter: custom AVAudioEngine module]
  TR --> NTAG[Adapter: native Swift tag module]
  FS --> RNFS[Adapter: file-system library]
  RP --> SQL[Adapter: SQLite plus migrations]
```

Dependency direction is downward only. Domain services import no React, no React Native and no audio, file or database library. They receive ports through constructor injection, so Jest tests them with fakes.

**Core entity ownership**

| Entity | Owner | Stored in |
|---|---|---|
| Track, Album, Artist (written by the scan) | LibraryService | SQLite |
| Folder (derived from track paths by query) | LibraryService | SQLite |
| Playlist, PlaylistItem | PlaylistService | SQLite |
| Favourite, RecentPlay | FavouritesService, RecentsService | SQLite |
| Play order and playhead | The engine (via PlayerEngine) | Native memory, snapshotted by SessionService |
| Session snapshot | SessionService | SQLite single-row table (decided) |
| Settings (sort order, speed, shuffle, repeat) | SettingsStore | MMKV |

**Telemetry:** none. There is no analytics and no crash-reporting SDK (NFR-01). Diagnostics use local logs only. Measurements for S0.4 and S7.3 come from manual Instruments runs and a debug-only in-app timer.

## Invariants and decisions

### AD-1 — Layered ports and adapters [ADOPTED from D8/R9]
- **Binds:** all
- **Prevents:** screens importing the audio library, file library or database directly. Builders coupling v1 to RNTP's API.
- **Rule:** Only adapters import third-party native-backed libraries. Domain services depend on port interfaces defined in `src/domain/ports`.
- **Why:** v2 equalizer likely forces a different engine, and the player is the riskiest dependency.

### AD-2 — SQLite is the source of truth for persisted data
- **Binds:** E0, E1, E5, E6
- **Prevents:** two copies of playlists or library rows (store plus DB) drifting apart.
- **Rule:** Every persisted entity lives in SQLite. Zustand holds only derived or transient state (current screen, mirrored player state, scan progress). Stores hydrate from repositories and never write to disk themselves. Settings use MMKV.
- **Why:** one write path makes crash recovery and migrations testable.

### AD-3 — The engine owns the play order and the playhead
- **Binds:** E3, E4
- **Prevents:** a JS queue and a native queue that disagree, wrong track shown, lock screen out of sync.
- **Rule:** The engine holds the play order and the playhead. PlaybackService sends commands (`setQueue`, `skipTo`, `move`, `remove`) through one command API and mirrors engine events into a store. JS never advances the queue on its own. PlaybackService additionally keeps the original (unshuffled) list of track IDs so shuffle off restores it from the current track onward. Shuffle is computed in JS and pushed to the engine as a new order.
- **Why:** shuffle off must return to the original order (edge case S4.1), and the native player must still advance when JS is suspended.

### AD-4 — PlayerEngine is the only audio-library import
- **Binds:** E3, E4, E9
- **Prevents:** engine-specific types leaking into domain code, a v2 rewrite of screens.
- **Rule:** `PlayerEngine` exposes commands (load queue, play, pause, seek, skipTo, setRate, setRepeat) and a normalised event stream (state, progress, track-changed, error, interruption). Rate is set through `setRate` with pitch preserved. The interface also declares an optional `audioProcessing` capability slot, unused in v1, so v2 can add equalizer parameters without changing callers. Now-Playing metadata and remote-command registration are engine responsibilities.
- **Why:** R9 says an equalizer needs `AVAudioEngine`, which would mean a custom module that also owns Now Playing.

### AD-5 — Track identity is the path relative to `Documents`
- **Binds:** E1, E5, E6
- **Prevents:** absolute paths in the database, fingerprint-based identity, playlist links to rows that vanish.
- **Rule:** `track_id` is the relative path, Unicode NFC-normalised. The unique index on it is case-insensitive **[Verify: iOS default file system is case-insensitive]**. Absolute paths are built at runtime from the current `Documents` location. A rename or move yields a new `track_id` (D2). Tags are never used as identity.
- **Why:** it implements NFR-05, D1 and D2 with no extra machinery.

### AD-6 — Playlist items reference a path, not a library row
- **Binds:** E1, E5, E6
- **Prevents:** playlist entries deleted when a file disappears, duplicate entries when the file returns.
- **Rule:** `playlist_items` store `track_id` text with no foreign key to `tracks`, plus a position. Unique on (playlist, track_id) (D3). A left join to `tracks` marks an entry "Unavailable" when no row matches (D1). A returning file at the same path matches again with no repair step. Favourites and recents do reference `tracks` with delete-cascade, so FR-03 holds: they drop entries whose file is gone, and a file that returns is not re-favourited (decided).
- **Why:** the join is the whole "Unavailable" feature.

### AD-7 — Scan is single-flight, incremental and off the JS thread
- **Binds:** E1, E7
- **Prevents:** overlapping scans, duplicate rows, a frozen UI at 5,000 tracks, indexing half-copied files.
- **Rule:**
  1. At most one scan runs. A request during a scan sets a "rescan again" flag.
  2. The directory walk runs natively and returns (relative path, size, mtime) entries in batches.
  3. The scanner diffs against SQLite by path, size and mtime. Only new or changed files go to the TagReader.
  4. It skips dotfiles (`.DS_Store`, `._*`), stops at a depth limit, does not follow symlinks, and ignores unsupported extensions.
  5. A file whose size changed since the previous check is deferred to the next scan.
  6. Each batch commits in one transaction, so a kill mid-scan leaves valid data.
  7. The UI reads cached rows first and shows progress only after about 1 second.
- **Why:** this meets NFR-04 and covers the S1.1 edge cases. Depth limit is 20 levels.

### AD-8 — Tags come from a native module, art is cached as files
- **Binds:** E1, E2
- **Prevents:** a slow or wrong tag reader choice, large images held in memory or stored as database blobs.
- **Rule:** `TagReader` returns title, artist, album artist, album, track and disc number, genre, duration and an optional art file path. The v1 adapter is a Swift module, TagLib-based, because AVFoundation reads FLAC Vorbis comments and art poorly. S0.4 can overturn this with evidence. Art is extracted once, resized to one or two thumbnail sizes, and stored under the app cache folder keyed by content hash. The database stores only the file path. Lists never load full-size art.
- **Why:** edge cases S0.4 and S1.3 call for encoding handling and memory limits.

### AD-9 — Forward-only versioned migrations, transactional writes
- **Binds:** E0, all data epics
- **Prevents:** data loss on update, half-written state after a crash.
- **Rule:** Schema version lives in `PRAGMA user_version`. Migrations are numbered TypeScript files that run in order, each inside a transaction. There are no down-migrations. Every multi-row write uses one transaction. If the database fails an integrity check on open, the app rebuilds the library by scanning and tells the user playlists could not be recovered. The app keeps no automatic backup copy of the database (decided).
- **Why:** S0.5 requires migrations that keep user data.

### AD-10 — Session restore is paused, local and never automatic
- **Binds:** E3
- **Prevents:** music starting on launch, restoring a queue with missing files, losing minutes of position.
- **Rule:** SessionService writes a snapshot (play order, original order, current track, position, shuffle, repeat, rate) every 30 seconds while playing (decided; a hard kill can lose up to 30 seconds of position, so story S3.7 must say that instead of "a few seconds"), and on pause, track change and entering background. Restore loads the engine paused. Missing tracks are dropped. Corrupt snapshots are discarded. Restore does not wait for the scan.
- **Why:** FR-32 and the S3.7 edge cases.

### AD-11 — Zero network, no hidden SDKs
- **Binds:** all, E7
- **Prevents:** a dependency that phones home, breaking "Data not collected".
- **Rule:** No analytics, crash-reporting, ad or remote-config dependency, including transitive ones. Every new dependency gets a review for networking code before it is added. Release builds do not start Metro or any dev server connection. `Info.plist` declares only needed keys. The app ships a `PrivacyInfo.xcprivacy` **[Verify: required-reason API declarations for file timestamps and key-value storage]**.
- **Why:** NFR-01 and S7.2.

### AD-12 — Lock screen shows what iOS allows, nothing more
- **Binds:** E3
- **Prevents:** promising lock-screen behaviour iOS does not offer.
- **Rule:** The engine supplies title, artist, album, art, duration and elapsed time, and registers play, pause, next, previous and seek commands. Previous and Next are plain in the app: a single tap on Previous goes to the previous track, always, with no "restart if past 3 seconds" rule (decided, supersedes the 3-second edge case). A single tap on Previous on the first track wraps to the last track (decided). A single tap on Next on the last track wraps to the first track, whatever the repeat mode (decided). When a track ends on its own with repeat off, playback stops at the end of the queue. A long press on either button jumps 30 seconds of song time back or forward (D9). The long-press jump exists in the app UI only. Help text promises nothing beyond that. **[Verify on device in S0.3.]**

## Consistency conventions

| Concern | Convention |
|---|---|
| Language | TypeScript strict. No `any` without a comment. No default exports outside screens |
| Folders | `src/domain` (types, ports, services), `src/adapters`, `src/ui`, `src/db` (schema, migrations), `ios/` for native modules |
| IDs | `track_id` = NFC relative path. `playlist_id` = integer primary key. No random UUIDs for tracks |
| Time | Durations and positions in milliseconds as integers. Timestamps in UTC epoch milliseconds |
| Errors | Adapters throw typed errors (`UnplayableFile`, `FileMissing`, `DbCorrupt`). Domain services return results or throw these. UI shows a short message and never crashes. Never swallow an error silently |
| Constants | Product thresholds live in one module: `RECENT_MIN_PLAY_SECONDS = 5` (D10), recents cap 100, speed range 0.5 to 2.0, consecutive-failure skip limit (assumed 5), session save interval 30 seconds |
| Sorting and search | Locale-aware, accent-insensitive collation. Stable second sort key `title` |
| State | Reads from repositories or the engine. Components never call adapters |
| Logging | Local only, behind one logger, debug builds only for verbose levels |
| Testing | Domain services unit-tested with fake ports. Playback behaviour tested manually on a real iPhone (E7 S7.4) |
| Accessibility | Every control has a label from day one. Layouts use flexible heights for Dynamic Type |
| Dependencies | Exact versions pinned. Upgrades are a separate, deliberate change |

## Stack

Versions are the latest on the npm registry at 2026-12-23. **[Verify]** that each one works with the chosen React Native version when you scaffold. Pin only what S0.1 proves.

| Name | Version seen | Notes |
|---|---|---|
| react-native | 0.89.1 | Confirm minimum iOS version covers iPhone 12 (R7) and which Node the CLI needs (npm lists `^22.13.0 \|\| ^24.3.0`) |
| typescript | 7.1.2 | Use the version RN's template supports. Check before upgrading |
| react-native-track-player | 4.1.2 | Last published 2025-09-24, so slow-moving. Compatibility with the current React Native architecture is unverified. See AD-4 and the engine risk below |
| @op-engineering/op-sqlite | 19.0.8 | Peer dependency on `react-native: *` is loose, so test on the chosen RN |
| react-native-mmkv | 4.3.2 | Settings only |
| @react-navigation/native, bottom-tabs, native-stack | 7.5.5, 7.24.0, 7.22.0 | Boring and current |
| react-native-screens, react-native-safe-area-context | 4.31.0, 5.11.1 | Navigation peers |
| react-native-reanimated | 4.8.1 | Player sheet, drag reorder |
| react-native-gesture-handler | 3.5.1 | Long press, drag |
| @shopify/flash-list | 2.3.3 | Track lists |
| zustand | 5.1.1 | Transient state |
| @dr.pogodin/react-native-fs | 2.41.0 | Use this maintained fork, not `react-native-fs` 2.20.0 (last published 2022-05) |
| react-native-draggable-flatlist | 4.0.3 | Last published 2025-05. Fallback: a small Reanimated drag list of our own |
| Tag reader | n/a | Native Swift module wrapping TagLib, confirmed in S0.4 |

**Engine risk, stated plainly.** The playback library is the least certain choice. It is slow-moving, and an equalizer later needs a different engine anyway. If S0.3 shows trouble with FLAC, pitch-preserving speed or lock-screen sync, build a small `AVAudioEngine` adapter in v1 instead of fighting the library. AD-4 makes that swap local.

## Structural seed and operations

**Deployment:** one iOS app, no servers. Environments are Debug (Simulator and device) and Release (TestFlight, later E8). Signing and TestFlight wait for E8.

**Operational envelope**
- Backups: none by the app. Device backups may include `Documents` **[Verify]**. Deleting the app deletes the user's files, so S7.6 warns the user.
- Scale rails: 5,000 tracks and 500 playlists render smoothly (S7.3). One folder may hold 2,000 files.
- Cost: none. There are no metered dependencies.
- Pre-ship gates: S7.2 (zero network requests, verified), S7.3 (performance), S7.4 (real-device pass), plus the S0.3 and S0.4 spike reports before build starts.

**Directory scaffold**

```
src/
  domain/    types, ports/, services/ (Library, Playback, Playlist, Favourites, Recents, Session)
  adapters/  player/, tags/, fs/, db/
  db/        schema.ts, migrations/0001_init.ts ...
  ui/        navigation/, screens/, components/, theme/
ios/         Sangeet/ (AppDelegate, Info.plist, PrivacyInfo.xcprivacy), native modules
```

**Core entities** (names and relationships only; columns belong to the build)

```mermaid
erDiagram
  ARTIST ||--o{ ALBUM : has
  ALBUM ||--o{ TRACK : contains
  ARTIST ||--o{ TRACK : performs
  TRACK ||--o{ FAVOURITE : "cascade delete"
  TRACK ||--o{ RECENT_PLAY : "cascade delete"
  PLAYLIST ||--o{ PLAYLIST_ITEM : contains
  PLAYLIST_ITEM }o..o| TRACK : "matches by track_id, no FK"
  SESSION_SNAPSHOT ||--|| SESSION_SNAPSHOT : "single row"
```

`ALBUM` and `ARTIST` are real tables, filled and pruned by the scan (decided). Album identity is album title plus album artist, so two "Greatest Hits" by different artists stay separate. The scan removes an album or artist once its last track is gone. Folders are derived from track paths by query.

## Capability map

| Epic | Module location | Governing decisions |
|---|---|---|
| E0 Setup and spikes | repo root, `src/db`, `ios/` | AD-1, AD-4, AD-8, AD-9 |
| E1 Scanning and empty state | `domain/services/Library`, `adapters/fs`, `adapters/tags` | AD-5, AD-7, AD-8, AD-11 |
| E2 Browsing | `ui/screens`, Library queries | AD-2, AD-8, conventions on sorting |
| E3 Core playback | `domain/services/Playback`, `Session`, `adapters/player` | AD-3, AD-4, AD-10, AD-12 |
| E4 Shuffle, repeat, speed, queue | `Playback` | AD-3, AD-4 |
| E5 Playlists | `domain/services/Playlist` | AD-2, AD-5, AD-6 |
| E6 Favourites and recents | `Favourites`, `Recents` | AD-5, AD-6 |
| E7 Quality | cross-cutting | AD-11, conventions |
| E9 Equalizer (v2) | new engine adapter | AD-4 |

## Findings, known issues and handoff

Written for the next agent or developer who picks this up without the original conversation.

### Findings from checking (2026-12-23)

| Finding | Effect |
|---|---|
| `react-native-track-player` 4.1.2 was last published 2025-09-24 | Compatibility with React Native 0.89 is unverified. S0.3 must prove it on a real iPhone |
| `react-native-fs` 2.20.0 was last published 2022-05 | Use `@dr.pogodin/react-native-fs` instead |
| `react-native-draggable-flatlist` 4.0.3 was last published 2025-05 | Test it on the pinned React Native. Fallback is a small Reanimated drag list |
| npm registry here is a corporate mirror | Re-check versions when scaffolding. Pin only what S0.1 proves |
| Not checked | React Native 0.89's minimum iOS version against iPhone 12. Which Info.plist and `PrivacyInfo.xcprivacy` entries Apple requires today. Whether TagLib builds cleanly in this project |

Everything about iOS behaviour below is from memory and tagged **[Verify]** until a device test confirms it.

### Known issues and what handles them

| Issue | Likely symptom | Handled by |
|---|---|---|
| Equalizer later needs `AVAudioEngine`, which `AVPlayer`-based libraries do not expose (R9) | v2 forces an engine rewrite | AD-4 interface. Custom engine accepted as v1 fallback |
| FLAC Vorbis comments and art are read poorly by AVFoundation | Missing titles and art for FLAC | AD-8 native TagLib module. S0.4 per-format check |
| JS tag parsers are slow on Hermes at 1,000 files | Frozen scan | AD-7 and AD-8: native work in batches |
| Two scans overlap (launch, foreground, "Open in…") | Duplicate rows | AD-7 single-flight with rescan flag |
| File still being copied | Tags unreadable, wrong size | AD-7 size-stability check, retry next scan |
| macOS junk files (`.DS_Store`, `._song.mp3`) | Ghost tracks | AD-7 skips dotfiles |
| Full-size art kept in memory or database | Memory growth, slow lists | AD-8 art cache files, thumbnails |
| Container path changes between updates | Playlists break | AD-5 relative paths |
| Case-insensitive file system, Unicode names | Duplicate or missing tracks | AD-5 NFC and case-insensitive unique index **[Verify]** |
| Shuffle with a native queue | Wrong order after shuffle off, queue drift | AD-3 engine owns order, original order kept for unshuffle |
| Lock-screen progress drifts at non-1.0 speed | Wrong progress bar | AD-4. Check in S0.3 **[Verify]** |
| Lock screen cannot show a long press | Users expect 30-second jump there | AD-12. App UI only |
| Interruptions, Bluetooth, route changes | Resume or auto-play at wrong moments | Test on a real device in S0.3 and S7.4 |
| App killed in background | Lost state | AD-10 snapshot every 30 seconds plus events |
| Dependency adds networking | Breaks "Data not collected" | AD-11 review of every dependency, including transitive |
| Dynamic Type and landscape break fixed-height layouts | Unreachable controls | Flexible heights from day one (conventions) |
| App Review sees an empty app | Rejection for minimal functionality | E8: sample royalty-free tracks in review notes |

### Decisions made in this conversation (beyond the source docs)

- Album and artist are real tables. Session snapshot lives in SQLite.
- Previous tap always goes to the previous track. Previous on the first track wraps to the last. Next on the last track wraps to the first, whatever the repeat mode. A natural track end with repeat off stops at the end of the queue.
- Long press on Previous or Next jumps 30 seconds of song time.
- Session position saves every 30 seconds (and on pause, track change, background).
- No automatic database backup. Favourites are not restored when a deleted file returns.
- Custom `AVAudioEngine` adapter is an accepted v1 fallback if S0.3 fails.

### Stories and docs that are now out of date

- [04-epics-and-stories.md](../04-epics-and-stories.md): S3.9 and FR-31 (remove "restarts the current one" for Previous), S3.1 (add wrap-around), S3.7 (position loss is up to 30 seconds, not a few), S0.5 (album and artist tables).
- [05-story-edge-cases.md](../05-story-edge-cases.md): drop the 3-second Previous rule in S3.1 and S3.9, and update open decisions 4 and 12.
- [02-requirements.md](../02-requirements.md): FR-31 wording.

### Suggested order of work

1. Sofia (`bmad-agent-po`): update the stories above.
2. Amelia (`bmad-agent-dev`): scaffold (S0.1), then spikes S0.3 and S0.4 on a real iPhone. Record results, and revise AD-4 and AD-8 if the spikes disagree.
3. Sally (`bmad-agent-ux-designer`): screens, portrait and landscape, with no Samsung assets.
4. Build in the order the source docs give: scan and database, library screens, player, playlists, favourites and recents, empty state, polish.

If a spike changes a decision, amend the `AD-n` in place and keep its number.

## Explicitly deferred decisions

| Decision | Owner | Trigger |
|---|---|---|
| Final playback library. A custom `AVAudioEngine` adapter in v1 is accepted as the fallback | E0 (S0.3) | Spike report |
| Final tag reader (TagLib module vs another) | E0 (S0.4) | Spike report |
| Table columns and indexes | E0 (S0.5) and each data epic | Story start |
| Sleep timer and gapless design | E4 | Only if built (both Could) |
| Equalizer engine design (bands, limiter, presets) | E9 | v2 planning |
| "Open in…" and AirDrop import handler details | E1 (S1.5) | Story start. Needs native `AppDelegate` work |
| Theme tokens, layouts, landscape variants | UX (Sally) | After spine |
| App Store review sample music and privacy policy URL | E8 | Release prep |

## Open questions

- **Remaining 05 decisions** (repeat-one on Next, search and folder queue scope, artist grouping, import name clash, sort rules): product owner. Needed by E2 to E4. They do not change this spine.

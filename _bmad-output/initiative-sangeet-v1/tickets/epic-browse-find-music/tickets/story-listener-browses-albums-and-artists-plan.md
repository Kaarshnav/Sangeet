---
title: 'Listener browses Albums and Artists'
type: feature
ticket: 'story-listener-browses-albums-and-artists'
created: '2026-12-24'
status: built
baseline_revision: 'c8819b803e1ac3094f37355db79ecc96763d2199'
route: full
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/album-artist-detail/EXPERIENCE.md, _bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-25 to E03-REQ-38; INV-4, INV-6, INV-9 (and INV-1 for new files)

**Problem:** The Albums and Artists segments are placeholders. There are no album or artist pages, and the library does not carry album artist, track, disc or year to the UI.

**Approach:** Group the existing song list in a pure domain module into albums and artists, add two list screens and two detail pages in the Library pane with a small route stack, and carry album artist, track, disc and year from tags to `LibrarySong`. Play and Shuffle reuse `NowPlayingStore`.

## Boundaries & Constraints

**Always:** INV-4 unavailable songs greyed, left out of counts and durations, never queued; INV-6 one VoiceOver element per row, headings for discs, 44pt+ targets, wrapping at large text; INV-9 EXPERIENCE.md wins over the mockup; INV-1 no networking in new files (add to the INV-1 test); Songs list and shell behaviour from 3.1 unchanged.

**Never:** Folders, Search, Home (3.3, 3.4); real playback, Now Playing screen (epic 4); the song or header ⋯ actions (Play next, Add to queue, Favourite, playlists); new dependencies; navigation libraries.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-25/27 | Albums grid, covers | art on all, mixed, none | two columns, name and artist; most common cover; mark tile if none | Cover load error shows tile |
| REQ-26 | Grouping | songs with no album tag | one "Unknown album" group | No error expected |
| REQ-28 | Compilation | three artists, no album artist | "Various artists"; rows show own artist | No error expected |
| REQ-29/30/31 | Album page | two discs, one song unnumbered, one album without year | header "year · N songs · M min" (no year if missing); disc headings; order disc, track, unnumbered last by file name | No error expected |
| REQ-32 | One song | single-song album | "1 song", Shuffle disabled | No error expected |
| REQ-33 | Album to artist | tap artist name | artist page opens; back returns | Artist with no songs of their own still opens |
| REQ-34/35 | Artists list | "ABBA", "abba " | one artist, combined count, initial avatar | No error expected |
| REQ-36 | Unknown artist | no artist tag | greyed "Unknown artist" opens a page | No error expected |
| REQ-37 | Artist page | four albums | collage, "4 albums · M songs", Albums grid, Songs list with album name | No error expected |
| REQ-38 | Play, Shuffle | tap on album or artist page | queue = page's available songs, shuffled for Shuffle | Unavailable songs skipped |
| INV-4 | Unavailable | one missing file | greyed row, uncounted in counts and minutes | Tap ignored |
| INV-6 | Accessibility | VoiceOver | "Artist: name, opens artist"; "Track 3, title, ..."; disc headings | No error expected |

</frozen-after-approval>

## Code Map

- `src/domain/services/songs.ts`, `NowPlayingStore.ts` -- display helpers, queue replace/shuffle (reused)
- `src/domain/ports/LibraryStore.ts`, `TagReader.ts`, `src/domain/tags.ts`, `ScanService.ts` -- song and tag shapes
- `src/adapters/db/SqliteRepositories.ts`, `src/db/migrations`, `ios/Sangeet/TagLibWrapper.mm` -- stored tags, native read
- `src/ui/shell/AppShell.tsx`, `tabs.ts`, `TopBar.tsx` -- placeholder slots, top bar
- `src/ui/songs/SongRow.tsx`, `Cover.tsx` -- reused row and cover

## Tasks & Acceptance

**Execution:**
- [x] `TagLibWrapper.mm`, `NativeTagReader.ts`, `TagReader.ts`, `ScanService.ts` -- read and carry year
- [ ] migration 0005, `SqliteRepositories.ts`, `LibraryStore.ts` -- columns album_artist and year, force one re-read, `listSongs` returns albumArtist, trackNo, discNo, year
- [x] `src/domain/services/browse.ts` -- pure grouping of albums and artists, track order, header text, cover pick, Various artists
- [x] `src/ui/browse/*` -- AlbumsScreen, ArtistsScreen, AlbumPage, ArtistPage, shared cards and header
- [x] `AppShell.tsx`, `TopBar.tsx`, `SongRow.tsx` -- route stack in Library pane, back button, album subline
- [x] `__tests__/browse.test.ts`, `browseScreens.test.tsx`, db and scan tests, INV-1 test -- one group per matrix row
- [ ] (hitl) VoiceOver, Dynamic Type, rotation, real two-disc and compilation files on a device -- hitl, not run here

**Acceptance Criteria:**
- WHEN the listener taps a song on an album or artist page, the system shall queue that page's available songs and not start audio.
- WHEN the listener leaves the Library tab and returns, the system shall show the same page.

## Implementation Notes

- No new dependencies. `LibrarySong` gained optional `albumArtist`, `trackNo`, `discNo`, `year`. Migration 0005 adds `tracks.album_artist` and `tracks.release_year` (named so to leave the db test's fake `year` migration alone) and sets `mtime_ms = -1`, so the next scan re-reads every file once and old libraries gain the fields. Year is new end to end: `TagLibWrapper.mm` (`tag->year()`), `NativeTagReader`, `TagData.year?`, `TrackUpsert.year?`. The Simulator build compiles the native change; reading a real year is unverified.
- The `albums` table folds a missing album artist into the track artist, so it cannot show a compilation. Grouping is done in `src/domain/services/browse.ts` from the song list (key: album name plus raw album artist, folded for case and spaces). A literal "Various Artists" album-artist tag counts as a compilation.
- "Various artists" opens a virtual page listing compilations (per EXPERIENCE.md); it is not in the Artists list. An album artist with no songs of their own still opens a page.
- Pages: `AppShell` keeps a route stack in state; the Library pane hides the lists (scroll kept) under a page; the top-bar left button becomes Back (`back-button`). Switching tabs keeps the page. A rescan that removes a page's songs returns to the lists. Albums and Artists build on first visit, then stay mounted.
- Track numbers show the tag value (or a dash); there is no invented numbering. Artist-page Shuffle is only disabled with no songs; the one-song rule applies to albums.
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 24 suites / 225 tests pass, Simulator build succeeded. Updated the 3.1 shell test: Albums is no longer a placeholder slot (Folders is).
- Not verified here (device, hitl): VoiceOver reading, Dynamic Type, rotation, FlashList numColumns look, real year and album-artist tags, the one-time re-read after upgrade. Header and song ⋯ menus are not built (out of scope). Collage and avatar are plain Views, not the mockup's styling.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 6 findings patched, 8 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | An album artist with no songs of their own got an artist page named after a track artist (REQ-33, 36); now named after the album artist. |
| medium | patch | An artist page omitted albums where the artist is only the album artist; included. |
| medium | patch | A rescan cleared the whole route stack; now only missing routes are popped and pages stay during a scan. |
| medium | patch | Tapping the current song on a page did not queue the page's songs (REQ-38); queue now replaced when it differs. |
| low | patch | Quadratic array copies and per-group collators in the index build; fixed. Migration 0005 test on a populated version 4 database added. |
| medium | defer | An album with "A" and "A feat. B" tracks becomes "Various artists" (literal REQ-28); same-name untagged albums by different artists merge (literal REQ-26). Ask product whether featured-artist and untagged cases need a softer rule. |
| low | defer | Index builds on every song change, not on first visit; natural-order file names; artist-page row VoiceOver omits the album; 2 or 3 album collage leaves blank quadrants; fixed 28pt track number column at large text. |
| low | rejected | Albums with only unavailable songs still listed (nothing produces unavailable songs yet); duplicate routes; blank centre title (contract silent). |

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- Device: two-disc album, compilation, one-song album, untagged files; Play on an artist page queues all that artist's songs.

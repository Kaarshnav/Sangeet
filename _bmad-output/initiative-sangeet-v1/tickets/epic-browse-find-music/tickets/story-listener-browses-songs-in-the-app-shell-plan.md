---
title: 'Listener browses Songs in the app shell'
type: feature
ticket: 'story-listener-browses-songs-in-the-app-shell'
created: '2026-12-24'
status: built
baseline_revision: 'c5bfe2bb7d11240fa2c9bcea63215c720ad5de15'
route: full
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-01 to E03-REQ-24, E03-REQ-53, E03-REQ-54; INV-1, INV-4, INV-6, INV-7, INV-8, INV-9

**Problem:** After a scan the app shows a plain list. There is no dock, top bar, theme choice, Library segments or real Songs screen.

**Approach:** Add a small state-driven shell (four dock tabs, top bar, Library segments) around a FlashList Songs screen, a persisted Light/Dark/System theme, and an in-memory now-playing store that Songs taps replace the queue in. Other tabs and segments are placeholder slots.

## Boundaries & Constraints

**Always:** INV-1 no networking (new dependency checked and added to the INV-1 test); INV-4 unavailable songs greyed, uncounted, never queued; INV-6 one VoiceOver element per row, 44pt+ targets, wrapping at large text; INV-7 rotation keeps scroll; INV-8 no Samsung assets; INV-9 EXPERIENCE.md wins over the mockup.

**Never:** Albums, Artists, Folders, Search, Home content, playlists (3.2, 3.3, 3.4); audio playback, Now Playing screen, dock card behaviour beyond a placeholder (epic 4); a theme picker; changes to scan, tag or database behaviour beyond one settings table.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-01/02/03 | Dock | with / without a loaded song | four tabs, active one filled; card only with a song | No error expected |
| REQ-04/05/06 | Top bar, segments | Home, Library, Playlists, Search | per-screen left and title; gear and ⋯ everywhere; no equalizer; four segments | No error expected |
| REQ-07/12 | Tab memory | scroll Songs, switch tab, return | tab stays mounted, scroll kept | No error expected |
| REQ-08/09/10 | Theme | System default; choose Dark; relaunch | System at first; restyles at once; saved choice reloaded | Unreadable saved value falls back to System |
| REQ-11 | Landscape | width > height | compact dock, wider rows | No error expected |
| REQ-13/14/15 | Songs order | accents, "The" titles | locale order, "The" under T, count, Play all, Shuffle | No error expected |
| REQ-17/18 | Tap | tap a song; tap the current one | queue = visible available songs, song current; second tap changes nothing | Tap on unavailable row ignored |
| REQ-19 | Current row | playing, then paused | pulse bars animate then stop; saffron title | No error expected |
| REQ-20/INV-4 | Unavailable | one missing file | greyed, red label, counts exclude, "K unavailable" line | No error expected |
| REQ-21/22/23 | Row data | no cover or failed load; no tags; zero duration | placeholder tile; Unknown labels; "--:--" | Cover load error shows placeholder |
| REQ-24 | Scanning | scan runs | banner shown, cached songs stay | No error expected |
| REQ-53/54 | Accessibility | VoiceOver; largest text | one label per row plus "now playing"; rows wrap | No error expected |

</frozen-after-approval>

## Code Map

- `src/ui/AppRoot.tsx`, `src/ui/HomeScreen.tsx` -- first-run router; its library branch now renders the shell
- `src/ui/theme.ts`, `src/db/migrations`, `src/adapters/db/SqliteRepositories.ts` -- tokens; settings table for the theme
- `src/domain/services/*` -- pure song formatting, ordering and queue logic
- `__tests__/*`, `test-utils/fakes.ts` -- existing test conventions

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `jest.config.js`, INV-1 test -- add @shopify/flash-list 2.3.3 (JS only), jest setup, test entry
- [x] `src/domain/services/songs.ts` -- display title, artist, album, duration, spoken label, locale sort, counts
- [x] `src/domain/services/NowPlayingStore.ts` -- in-memory queue and current song; replaceQueue, playAll, shuffle, tap rule
- [x] migration 0004, `SettingsStore` port, SqliteRepositories -- key/value settings
- [x] `src/ui/theme.ts`, `ThemeProvider.tsx` -- preference, persistence, dock tokens
- [x] `src/ui/shell/*` -- AppShell, TopBar, Dock, LibrarySegments with tab and segment registries
- [x] `src/ui/songs/*` -- SongsScreen, SongRow, PulseBars, ScanBanner
- [x] `src/ui/AppRoot.tsx`, `HomeScreen.tsx`, `src/app/services.ts` -- wire everything
- [x] `__tests__/*` -- one test group per matrix row
- [ ] (hitl) 1,000-song fling at 55 fps on a device -- hitl, not run here

**Acceptance Criteria:**
- WHEN the listener taps a song, the system shall not start audio in this story.
- WHEN the theme is System and the device mode flips, the system shall restyle without a restart.

## Implementation Notes

- Dependency: `@shopify/flash-list` 2.3.3 only (JS, no podspec, no pod install; Simulator build succeeded). No React Navigation, Reanimated, zustand or MMKV: four fixed tabs and one persisted value do not need them. INV-1 test now checks flash-list (no podspec, no fetch/XHR/WebSocket) and the new UI files.
- Shell: `AppShell` keeps all tab and segment panes mounted and hides inactive ones with `display: none` (scroll memory). `tabs.ts` holds the tab and segment registries; Albums/Artists/Folders/Home/Playlists/Search are labelled placeholder slots. Initial tab is Library until Home exists (`INITIAL_TAB`). The first-run router (`HomeScreen`) renders `AppShell` instead of the removed `LibraryList`; the dock is not shown on the empty-state screens.
- Theme: `ThemeProvider` + `useTheme` (Light/Dark/System, System default), choice saved in a new SQLite `settings` table (migration 0004) instead of MMKV. No picker UI; `useThemePreference().setPreference` is the hook for it. Dock tokens added from DESIGN.md.
- Queue: `NowPlayingStore` (in-memory) holds queue, current song and play flag; tap, Play all, Shuffle replace the queue with available songs of the sorted list; tapping the current song is a no-op. No audio starts. Dock card play/pause and Next only change this store (epic 4 replaces them); progress line is static.
- `LibrarySong.available` added (always true from `listSongs`, because the scan deletes missing files today); the Unavailable row, count and "K unavailable" line are built and tested but nothing yet produces an unavailable song. Top bar gear is inert (settings screen out of scope); the menu offers Rescan and Open Sangeet folder in Files through an action sheet.
- Songs sort in JS with `Intl.Collator` (device locale, numeric) and track id as the stable tie-break; the SQL `ORDER BY` is now only the initial order.
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 22 suites / 186 tests pass, Simulator build succeeded.
- Not verified here (device/Simulator, hitl): 1,000-song fling fps (REQ-16; measurement not recorded), scroll position surviving `display: none` and rotation inside FlashList, landscape safe areas, VoiceOver and largest Dynamic Type on a real layout, pulse-bar animation, theme flip while running.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 8 findings patched, 6 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Cover failure state leaked across recycled list rows and art paths with `#`, `?`, `%` did not load (REQ-21); fixed. |
| medium | patch | Spoken duration read "0 minutes 5" under a minute (REQ-53); units on every part. |
| medium | patch | Queue and dock card kept ids of files a rescan removed; store now pruned on library change. |
| medium | patch | Tapping the current song while paused did not keep it playing (REQ-18); now resumes. |
| low | patch | Scanning banner showed on sub-second scans; native action sheet ignored a forced theme (REQ-09); inert Settings gear is now disabled for VoiceOver; collator `numeric` option removed (REQ-14). |
| medium (unverified) | defer | Saved theme loads after the database opens, so a forced Dark can flash the System theme on launch. |
| medium (unverified) | defer | FlashList scroll offset inside a `display: none` pane may be lost on tab switch; needs the device check. |
| low | defer | Landscape dock only trims padding; dock card does not grow with Dynamic Type; Reduce Motion ignored by pulse bars; placeholder copy not in contract. |
| low | rejected | `available` always true from `listSongs()` (the scan deletes missing files today; the row is unit-tested). |

## Design Notes

No React Navigation: four fixed tabs need no stack, and keeping panes mounted gives scroll memory. Settings live in SQLite, not MMKV, to avoid a native pod for one value. Initial tab is Library until Home exists (3.4).

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- Device: 1,000 songs, fling Songs, rotate, flip theme, tap a song; record fps in the plan.

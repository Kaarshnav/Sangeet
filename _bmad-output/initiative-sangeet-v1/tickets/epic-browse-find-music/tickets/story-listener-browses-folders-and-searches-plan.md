---
title: 'Listener browses Folders and searches'
type: feature
ticket: 'story-listener-browses-folders-and-searches'
created: '2026-12-24'
status: built
baseline_revision: 'ed8b2fcd7deb4f322175c1debe8f1536887b85c9'
route: full
route_source: pinned
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-39 to E03-REQ-46; INV-4, INV-6, INV-9 (and INV-1 for new files)

**Problem:** The Folders segment and the Search tab are placeholders: the listener cannot walk the Documents tree or find a song, album or artist by typing.

**Approach:** Build a folder tree from song track ids in a pure domain module and a Folders screen with in-screen back navigation; add a pure accent- and case-folding search plus a Search screen with a debounced field and one mixed result list. Queue and page opening reuse `NowPlayingStore` and the shell route stack.

## Boundaries & Constraints

**Always:** INV-4 unavailable songs greyed, out of folder counts, skipped when queued; INV-6 one VoiceOver element per row, 44pt+ targets, wrapping at large text; INV-9 EXPERIENCE.md wins over the mockup; INV-1 no networking in new files (add to the INV-1 test); Songs, Albums and Artists screens unchanged.

**Never:** results grouped by type, sorting options, Genres; Home (3.4); real playback or Now Playing screen (epic 4); playlists; new dependencies; navigation libraries.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-39 | Folder tree | deep subfolder, folder with only unavailable songs, 2,000-song folder | name and recursive available song count per folder; open and back work; large folder in a virtualized list | Empty folder shows an empty list |
| REQ-40 | Folder queue | tap a song in a folder with two subfolders | queue = folder songs by title, then each subfolder (by name) songs | Unavailable songs skipped |
| REQ-41 | Folder removed | open folder disappears after rescan | screen shows nearest existing parent | No crash |
| REQ-42 | Search empty | field empty | hint "Search your songs, albums and artists." | No error expected |
| REQ-43 | Live filter | type "bea" quickly | one result update after the last keystroke, within 300 ms | No error expected |
| REQ-44 | Loose match | "cafe" vs "Café"; "CAFÉ"; Hindi query | all match; Devanagari marks kept | No error expected |
| REQ-45 | No results | "zzzz" | "No results" and "Try a different song, album or artist." | No error expected |
| REQ-46 | Result taps | tap song, album, artist | song: queue = song results in list order; album, artist: page opens, back returns to Search | Unavailable song tap ignored |
| INV-6 | Accessibility | VoiceOver | folder row "Name, N songs, folder"; result rows say type | No error expected |

</frozen-after-approval>

## Code Map

- `src/ui/shell/AppShell.tsx`, `tabs.ts` -- folders and search placeholder slots, route stack
- `src/domain/services/NowPlayingStore.ts`, `songs.ts`, `browse.ts` -- queue, display helpers, album and artist index
- `src/ui/songs/SongRow.tsx`, `Cover.tsx`, `src/ui/browse/ArtistAvatar.tsx` -- reused rows
- `__tests__/appShell.test.tsx`, `inv1-dependencies.test.ts` -- slot test to update, INV-1 list

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/services/folders.ts` -- tree from track ids, counts, queue order, nearest existing path
- [x] `src/domain/services/search.ts` -- fold, match, mixed ranked results
- [x] `src/ui/browse/FoldersScreen.tsx` -- folder and song rows, back row, removed-folder fallback
- [x] `src/ui/search/SearchScreen.tsx` -- field, debounce, hint, no-results, result rows and taps
- [x] `src/ui/shell/AppShell.tsx` -- mount both; open page from Search with return to Search
- [x] `__tests__/folders.test.ts`, `search.test.ts`, `foldersSearchScreens.test.tsx`, `appShell.test.tsx`, INV-1 test -- one case per matrix row
- [ ] (hitl) remove an open folder in Files and rescan; 2,000-file folder fling; VoiceOver -- device, not run here

**Acceptance Criteria:**
- WHEN the listener leaves Search and returns, the system shall show the same query and results.
- WHEN a song is tapped in Search or Folders, the system shall queue without starting audio.

## Implementation Notes

- No new dependencies. Folders come from track ids (`folders.ts`); the root shows as "All folders". Empty folders cannot exist (no songs, no folder); a folder with only unavailable songs shows "0 songs". Own songs sort by title, subfolders by name; queue = own songs then subfolders depth-first. Counts read "2000 songs" (no separator, as in Songs).
- Removed folder: `FoldersScreen` derives the nearest existing parent from the tree and writes it back to its path state, so a later reappearance does not jump the user back. It runs on every songs change, including mid-scan.
- Folders navigation is inside the screen (a Back row and a title), not the shell route stack, so the top-bar Back stays for album and artist pages.
- Search: `foldSearch` strips only U+0300 to U+036F, so Devanagari vowel signs stay distinct. Every word of the query must appear in title, artist or album (songs), name or artist (albums), name (artists). One mixed list: names starting with the first word first, then by name. Albums match on their artist too, so "bea" lists the Beatles' albums. Debounce 150 ms (`SEARCH_DELAY_MS`).
- Result taps: a song queues the song results in list order (albums and artists are not queued); album or artist opens its page in the Library pane, and Back returns to Search with the query kept (`returnTo` in `AppShell`, cleared when the Library tab is chosen from the dock).
- Updated the 3.1 shell test (Folders and Search are no longer slots) and the INV-1 file list. Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 27 suites / 250 tests pass, Simulator build succeeded.
- Not verified here (device, hitl): removing an open folder in Files and rescanning, a real 2,000-file folder fling, VoiceOver and Dynamic Type on both screens, keyboard behaviour over the dock, Hindi typing. Search field has no cancel button beyond the system clear; no Search empty-field focus on tab open.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 8 findings patched, 7 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Search refolded text inside the sort and for every song on every query (REQ-43, 300 ms); folds cached, 5,000-song test added. |
| medium | patch | Back from a page opened in Search could land on a stale Library page (REQ-46); routes now record they came from Search. |
| medium | patch | Case-only folder variants split counts; folders group by the folded key. |
| low | patch | Keyboard stayed up when a result opened a page; folder fallback ran mid-scan; folder list kept its scroll across folders; song results did not say their type; placeholder was not the contract text; a combining-mark-only query showed "No results"; ø æ œ ß ł đ ı were not folded. |
| low | defer | Search ranking is substring and name-only, so an artist search is flooded with that artist's songs. Ask product whether artists and albums should rank first. |
| low | defer | Search results have no VoiceOver live announcement; Back row differs from the top-bar Back on other pages; the keyboard blur has no test (no native input in the test renderer). |
| low | rejected | Search includes unavailable songs (greyed, never queued); empty folder name (the path normaliser prevents it); folder tree collator per folder (minor). |

## Design Notes

Folders come from song track ids only, so a folder with no songs at all cannot exist; one with only unavailable songs shows count 0. Search debounce is 150 ms.

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors
- `npm test` -- expected: all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- expected: BUILD SUCCEEDED

**Manual checks (if no CLI):**
- Device: two-deep folder tap, search "cafe", "zzzz", remove an open folder in Files.

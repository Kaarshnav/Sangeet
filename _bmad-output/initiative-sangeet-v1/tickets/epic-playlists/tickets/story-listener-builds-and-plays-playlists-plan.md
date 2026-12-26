---
title: 'Listener builds and plays playlists'
type: feature
ticket: 'story-listener-builds-and-plays-playlists'
created: '2026-12-26'
status: built
baseline_revision: 'e57652ad4cb1977e6fff297f82f5199520260aeb'
route: full
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/playlist-detail/EXPERIENCE.md, _bmad-output/ux/pickers-and-import/EXPERIENCE.md, _bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E05-REQ-01..E05-REQ-37, INV-2, INV-4, INV-6, INV-9, OKR-3

**Problem:** The Playlists tab is a placeholder: a listener cannot create, fill, reorder, rename, delete or play a playlist, and missing files have no Unavailable state there.

**Approach:** Add a PlaylistService over a SQLite store (items hold a relative path with no foreign key, a left join to tracks gives Unavailable), plus the Playlists tab, playlist detail, Add to playlist, New playlist and Add songs sheets, wired into song menus, Now Playing, album and artist pages.

## Boundaries & Constraints

**Always:** INV-2 (items store NFC relative track ids); INV-4 (unavailable entries stay, are greyed, skipped, uncounted, never offered to add); INV-6 (labels, 44pt targets, Move up/down actions); INV-9 (EXPERIENCE.md wins over mockups). AD-6: no foreign key from playlist_items to tracks; every multi-row write in one transaction (AD-9); migrations forward-only.

**Never:** Heart, Favourites and Recently played screens or lists (story 2; leave extension points); changing queue behaviour or the Now Playing layout (playlist edits never touch the queue); sorting options; new dependencies; writing device results.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-01/02/03 | List | 3 then 500 playlists, some songs missing | Favourites, Recently played, playlists A to Z with available counts, New playlist | None |
| E05-REQ-04/05/06/23 | Name rules | "  Road trip ", "", "   ", 70 characters, duplicate, rename | Trimmed, cut to 60, duplicates allowed, "Created “Road trip”" | Empty: Create disabled, "Name can’t be empty" |
| E05-REQ-07/08/09/10/11 | Add one song | New, held, not held | "Created “x” with 1 song", "Added to x", "Already in this playlist" with no change, "✓ Added" | None |
| E05-REQ-12/13/22/21 | Bulk and picker | Album with 10 (2 held, 1 missing), picker | "Added 8, 2 already in playlist", unavailable never offered, held greyed "In playlist", "Added N to x" | None |
| E05-REQ-14..17/35/36 | Detail and play | Unavailable entry, identical-tag twins, 5,000 songs | Counts and minutes exclude it; tap, Play, Shuffle skip it; twins both added | None |
| E05-REQ-18/19 | Row menu, remove | Remove one | Entry gone, file stays in Songs | None |
| E05-REQ-24/27 | Delete, reorder while playing | Playlist playing | Rows gone, queue unchanged | None |
| E05-REQ-25/26/34 | Reorder, restart | Move first to last, reopen after migration | Order saved at once and kept | Failed write leaves the shown order reloaded |
| E05-REQ-28/30/31 | Empty, all unavailable, tap missing row | Each state | Copy, Play and Shuffle disabled, Remove and OK dialog | None |
| E05-REQ-29/32/33 | File deleted, returns, renamed | Rescan removes then re-adds | Unavailable, then playable with one entry; renamed stays Unavailable | None |
| E05-REQ-37 | VoiceOver | Rows, Edit | "Title, unavailable", "Remove title from playlist", Move up and Move down | None |

</frozen-after-approval>

## Code Map

- `src/db/migrations/0006_playlist_index.ts`, `migrate.ts` -- index for "which playlists hold this song"
- `src/domain/ports/PlaylistStore.ts`, `src/adapters/db/SqliteRepositories.ts` -- store port and SQL
- `src/domain/services/PlaylistService.ts`, `playlists.ts` -- name rules, messages, counts, change signal
- `src/ui/playlists/*` -- tab, detail, sheets, provider, collage; `AppShell.tsx`, `TopBar.tsx`, `SongMenuContext.tsx`, `NowPlayingScreen.tsx`, album and artist pages, `services.ts`, `AppRoot.tsx` -- wiring

## Tasks & Acceptance

**Execution:**
- [x] Migration 0006, store port, SQL implementation -- items, counts, collage, move, remove
- [x] `PlaylistService` and helpers -- every matrix row
- [x] Playlists tab, detail, edit mode and drag, sheets, picker, provider -- screens
- [x] Wire shell, song menu, Now Playing, album and artist pages, services -- entry points
- [x] Tests: `playlistService.test.ts`, `playlistMigration` in `db.test.ts`, `playlistScreens.test.tsx`
- [ ] Device checks (hitl): 500 playlists and 5,000-song scroll, drag feel, VoiceOver, delete file then rescan, force-quit

**Acceptance Criteria:**
- WHEN the app is relaunched, the system shall show the same playlists, order and songs.
- WHERE a screen needs a playlist, it shall use PlaylistService and never touch SQL.

## Implementation Notes

- No new dependencies. Migration 0006 only adds an index on `playlist_items(track_id)`; tables came from 0001. Items store the NFC relative id with no foreign key; `listEntries` left-joins `tracks`, so a scan that removes a track turns the entry Unavailable and a returning file at the same path matches again (no repair, one entry). A rename or move is a new path and is never linked (E05-REQ-33). Positions are dense; remove and move shift the range in SQL inside one transaction.
- `PlaylistService` owns name rules (trim, cut to 60 characters by code point), toast copy and a `getVersion/subscribe` change signal; screens reload on it and when the library list changes (rescan). Add outcomes: one song "Added to <name>", several "Added 8, 2 already in playlist" (or "Added N to <name>" when none were held), none new "Already in this playlist" (the contract has no text for an all-held bulk add, so it reuses that).
- UI is under `src/ui/playlists/`. `PlaylistProvider` wraps the shell and renders sheets as plain overlays (not `Modal`), so the Now Playing modal mounts its own `PlaylistOverlayHost origin="player"` and a sheet opened there shows above it. Entry points use `usePlaylistActions()` and hide when no provider exists, so earlier screens and tests are unchanged. The long-press menu reads the actions through a ref to keep its callback stable.
- Edit drag reuses the queue's approach (PanResponder on the handle plus `dragTarget`); Move up and Move down are VoiceOver actions. Untested on a device: drag feel, no auto-scroll, FlashList recycling while dragging, 500-playlist and 5,000-song scroll.
- Left as extension points for story 5.2: the Favourites and Recently played rows on the tab are inert (disabled) without `onOpenFavourites` and `onOpenRecents`; `PlaylistExtensions.favourites` adds the Favourites row to the Add sheet; `onToggleFavourite` adds "Favourite" to the playlist row menu. Until then the row menu has four entries plus Cancel, not five (E05-REQ-18 is met when 5.2 lands).
- Spec readings: the playlist detail has its own top bar (back, Edit, disabled Settings gear, ⋯ with Rename and Delete playlist); the shell top bar is hidden there. Rename reuses the New playlist sheet with a Save button. "Add all to playlist" is a link under Play and Shuffle on album and artist pages. The detail ⋯, row menus and delete confirm use ActionSheetIOS and Alert like the rest of the app. A tap on a held row in the Add sheet closes it with "Already in this playlist".
- Known limits: the join matches paths by ASCII case (NOCASE) like `tracks.track_id`; non-ASCII case variants of one path are not joined (the existing track_key issue in deferred-work). A playlist row's collage shows the first four available songs' art, a song without art shows the brand tile.
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 39 suites / 539 tests pass (new: playlistService 30, playlistScreens 29), Simulator `xcodebuild ... build` succeeded. Device checks (hitl) not run.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 8 groups patched, 7 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Toasts such as "Order saved" went to a player layer hidden inside the collapsed Now Playing modal, and a sheet opened from the player stayed stuck (REQ-26); routing follows modal visibility and the sheet clears on collapse. |
| medium | patch | A non-ASCII case rename made a playlist entry Unavailable yet impossible to re-add (REQ-32, 33, INV-4); migration 0007 adds a folded key to playlist items and the joins use it. |
| medium | patch | Database failures in sheets and detail actions escaped as unhandled rejections and left sheets silent; errors now show "Couldn't save. Try again." and adding to a deleted playlist is atomic with its own message. |
| medium | patch | Empty-name message only after the first keystroke (REQ-05); `maxLength` counted UTF-16 units and blocked 60-character emoji names (REQ-04, 23). |
| low | patch | Hidden panes reloaded on every library change and an older reload could restore the old order after a drag; New playlist button was not last (REQ-01); unavailable row cover was not grey; Sheet lacked VoiceOver escape. |
| low | defer | Playlist row menu has four of five entries and the Add sheet no Favourites row until story 5.2 supplies the extension. |
| low | defer | Dragged row may still draw under later rows inside FlashList cells; drag has no auto-scroll; Move up and down exist only as VoiceOver actions. |
| low | defer | Bulk add copy ("Already in this playlist" when all held, "Added N to name") is not in the contract; Settings gear on playlist detail is disabled. |
| low | rejected | Playlist list window-function query cost (measure at 500 playlists on a device); "✓ Added" marker only for single-song offers (matches the contract text). |

## Design Notes

Items use `ORDER BY position` with dense positions; remove and move shift the range in SQL inside one transaction. The Favourites and Recently played rows and the Favourite menu entry stay inert or hidden until story 5.2 supplies handlers.

## Verification

**Commands:**
- `npx tsc --noEmit` -- no errors
- `npm run lint` -- clean
- `npm test` -- all suites pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- succeeds

**Manual checks (if no CLI):**
- Device (hitl): see the last task.

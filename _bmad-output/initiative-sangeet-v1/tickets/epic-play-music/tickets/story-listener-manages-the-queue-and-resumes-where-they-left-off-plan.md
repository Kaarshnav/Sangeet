---
title: 'Listener manages the queue and resumes where they left off'
type: feature
ticket: 'story-listener-manages-the-queue-and-resumes-where-they-left-off'
created: '2026-12-24'
status: built
baseline_revision: 'cc475de657f7b89c3904b0f9b5b0f310552db178'
route: full
route_source: pinned
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/queue/EXPERIENCE.md, _bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E04-REQ-55..E04-REQ-77, INV-2, INV-3, INV-4, INV-6, INV-9, OKR-2

**Problem:** The queue cannot be seen or edited, a song cannot be queued to play next, and after the app is killed nothing is restored: the listener starts from an empty player.

**Approach:** Add queue commands to PlaybackService (play next, add, move, remove, clear, jump) that re-order the engine around the playing song, and a Queue sheet opened from Now Playing. Add a SessionService that saves a JSON snapshot to `session_snapshot` on events and every 30 s of playback, and restores it paused at launch without waiting for the scan.

## Boundaries & Constraints

**Always:** INV-2 (snapshot holds relative track ids only); INV-3 (restore loads paused, nothing plays); INV-4 (unavailable songs are never listed or restored); INV-6 (rows read "Title, artist, position N of M", Move up/down/top actions, targets >= 44pt); INV-9 (EXPERIENCE.md wins over the mockup). AD-3: engine owns order, service sends commands. AD-4: only `src/adapters/player` imports the audio library. AD-10: save every 30 s while playing and on pause, song change, background; missing songs dropped; corrupt snapshot discarded.

**Never:** Playlists, favourites heart or "Favourite" menu entry, "Add to playlist"; sleep timer; gapless; new dependencies; changing Previous 3 s rule (AD-12 open) or 4.1 and 4.2 controls; writing device results.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-55/56/57 | Open queue, jump | Playing, one added song, shuffle on; tap a row | Now playing, Playing next, Next from with "Shuffled"; row tap jumps | None |
| E04-REQ-58/59 | Reorder, row menu | Drag or move action across groups; open menu | Order changes, "Order saved"; menu offers Play next (Next from rows) and Remove | None |
| E04-REQ-60/61/62 | Play next, add, repeats | Song to top, song to end of Playing next, same song twice | Positions as asked; both entries kept | Empty player: queue loads paused |
| E04-REQ-63/64/65 | Remove current, clear, last | Remove current; confirm Clear; nothing after current | Next song plays; upcoming gone, current plays on; "That's the last song", Clear hidden | Removing the only song empties the player |
| E04-REQ-66/67/68 | Playlist, 5,000, unavailable | Queue edits; large queue; missing file | Playlists untouched; list virtualised; song not listed | None |
| E04-REQ-69 | VoiceOver row | Focus a row | "Title, artist, position N of M"; Move up, Move down, Move to top | None |
| E04-REQ-70 | Save | Play 40 s, pause, change song, background, queue edit | Writes at 30 s, then on each event | A failed write is ignored |
| E04-REQ-71/72/77 | Restore | Saved session, relaunch, scan still running | Dock card shows song at position, paused; queue, shuffle, repeat, speed back; no sound | None |
| E04-REQ-73/74/75/76 | Bad snapshot | Queue files missing; current missing; position past end; unreadable JSON | Missing dropped; empty player; starts at 0:00; clean start | Corrupt row is deleted |

</frozen-after-approval>

## Code Map

- `src/domain/services/PlaybackService.ts`, `NowPlayingStore.ts` -- queue commands, `upNext` boundary, queue view, restore
- `src/domain/ports/PlayerEngine.ts`, `RntpPlayerEngine.ts`, `test-utils/FakePlayerEngine.ts` -- `reorder` takes the playing index (repeated songs)
- `src/domain/ports/SessionStore.ts`, `SqliteRepositories.ts`, `src/domain/services/SessionService.ts` -- new snapshot storage, save, restore
- `src/ui/queue/*` -- Queue sheet, rows, drag; `NowPlayingScreen.tsx`, `AppShell.tsx`, `SongRow.tsx` -- wiring and long-press menu
- `src/app/services.ts`, `src/ui/AppRoot.tsx` -- compose and start the session

## Tasks & Acceptance

**Execution:**
- [x] Engine port, RNTP adapter, fake -- `reorder(tracks, currentId, currentIndex?)`
- [x] `PlaybackService`, `NowPlayingStore` -- playNext, addToQueue, move, remove, clear, jump, queue view, restore
- [x] `SessionStore` port, `SqliteRepositories`, `SessionService` -- snapshot save and restore
- [x] `src/ui/queue/`, `NowPlayingScreen`, `AppShell`, `SongRow`, `services.ts`, `AppRoot` -- screens and wiring
- [x] `__tests__/queueService.test.ts`, `sessionService.test.ts`, `queueScreen.test.tsx` -- every matrix row
- [ ] Device checks (hitl): drag feel, 5,000-row scroll, VoiceOver actions, kill and relaunch, kill during a save

**Acceptance Criteria:**
- WHEN the app launches with a saved session, the system shall not play or load audio until the listener presses play.
- WHERE a screen needs queue data, it shall use the store and never import the audio library.

## Implementation Notes

- No new dependencies and no gesture library. Drag uses a `PanResponder` on the row's ≡ handle; the drop slot comes from the fixed row and header heights (`dragTarget`, tested as pure math). The drag itself (feel, auto-scroll near the edges, FlashList recycling while dragging) is untested on a device; Move up, Move down and Move to top are VoiceOver actions on every row and work without dragging. Drag does not auto-scroll, so a very long move needs the actions or several drags.
- Model: `PlaybackService` keeps `upNext`, the count of listener-added songs right after the current one ("Playing next"). Forward moves use up that many; a backward move resets it to 0, but only through `setIndex` (moveTo, native advance), so edits and shuffle never reset it (those songs then show under "Next from" after a Previous). `NowPlayingStore` mirrors a `QueueView {ids, index, upNext}` so rows can repeat a song; rows are identified by play-order position. Every queue entry is its own object (listener-added ones are copies), so `original` (the unshuffled library list, never holding Playing next entries) is edited by identity: without shuffle it is derived from the order minus the run; with shuffle, moving a row into the run copies it and drops it from `original`, moving one out adds it back after the current song, and removals drop that exact entry. Shuffle on keeps Playing next right after the current song and drops the current song's library copy from the rest; shuffle off rebuilds the original order with the run after the current song (a listener-added current song takes the place of its library copy, or goes last if none). Restore re-binds the saved ids to such entries.
- Repeated songs: the service now finds songs by position nearest to the current one (`indexOf(id, near)`, `slot`, `onTrackChanged`) and `PlayerEngine.reorder` takes an optional `currentIndex` (RNTP adapter uses it). Native advance between two copies is detected by index, not id. Error handling for a failing copy of a repeated song picks the copy nearest the current one.
- Queue edits go through the existing reorder path (no reload, no gap), except Remove current, which reloads the engine on the next song (`begin`, shared with `setQueue`); removing the last song waits on the previous one paused (repeat all wraps), and the only song empties the player. Moving a row to the very first place always makes it "Playing next".
- Session: `SessionService` (domain) writes JSON `{v, order, original, index, upNext, positionMs, shuffle, repeat, rate}` of relative ids into the single `session_snapshot` row (one `INSERT ... ON CONFLICT` statement, so a kill mid-save leaves the old row whole). Saves on song change, pause, queue and mode changes, `AppState` not `active` (wired in `AppRoot`), and on a progress tick once 30 s passed since the last save while playing (no timer, so no work while paused). Writes coalesce. A queue that empties clears the row. Restore reads the library database and stats files (batches of 32); the listener's own play before the restore ends wins. Saves are held until restore ends (a background event meanwhile is remembered, and a song the listener started is saved after it); `stop()` cancels a pending `start()`; the snapshot is built one microtask after the trigger from the service's own index and position. A saved speed (setting or snapshot) is shown at once but sent to the engine only on the first play (INV-3). Restore starts in `AppRoot` after the services open, so the dock card shows when the library loads, not after the scan.
- UI: `QueueScreen` is a modal nested in the Now Playing modal (a sibling modal cannot present over the first on iOS), opened by the ☰ button that now shows when `NowPlayingScreen` gets `library`. The "Next from" label is generic ("Next from your library") because lists carry no name yet (playlists and album names are later work). "Favourite" is not in the row menu. Long press on any song row (via `SongMenuProvider`, Alert based) offers Play next and Add to queue; a VoiceOver action opens the same menu. The Now playing card has a ⋯ menu and a VoiceOver action to remove the current song. Rows have a minimum height and report measured heights for the drag math. The footer note always shows (the layout contract does not hide it). The nested modal allows all orientations. Row menu is an Alert; the Clear confirm is an Alert with the contract copy.
- Spec reading: "position N of M" counts the upcoming rows shown. "That's the last song" shows whenever a song is current and nothing follows; "Nothing up next" shows when no song is current.
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 37 suites / 463 tests pass (new: queueService 23, sessionService 22, queueScreen 14, one rntpEngine test). Simulator `xcodebuild ... build` succeeded. Device checks (hitl) not run.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 9 groups patched, 6 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| high | patch | A background event during restore cleared the saved session (INV-3, AD-10); saves are held until restore ends and `stop()` cancels a pending start. |
| high | patch | Queue edits lost or duplicated songs: moving a Playing-next row within the run demoted it, and shuffle on and off after edits duplicated, dropped or mis-ordered songs (AD-3). Each queue entry is now its own object and `original` is edited by entry. |
| medium | patch | Restore applied a saved speed while paused (INV-3 risk); the rate is now sent to the engine on the first play only. |
| medium | patch | The current song could not be removed from the queue (REQ-63), the nested queue modal forced portrait (INV-7), rows clipped at large text, drag math assumed fixed heights. |
| medium | patch | The first save after a song change could carry the previous song's position; every row re-rendered on any song change through the menu context. A test asserted nothing about the scan. |
| medium (unverified) | defer | The engine reorder is remove-all-then-re-add, O(n) for 5,000 songs and longer than the 500 ms echo window, so a song ending right after an edit can be swallowed. |
| low | defer | "Next from" always reads "your library" (lists carry no name until playlists); drag has no auto-scroll; row menu is an Alert, not an anchored menu; VoiceOver action for the row menu ignores the action name. |
| low | rejected | Restore loads the engine paused at launch (satisfies "no sound", INV-3); stale `source` after edits when tapping the current song; double "Order saved" announcement; full snapshot cost (measure on the 5,000-song check). |

## Verification

**Commands:**
- `npx tsc --noEmit` -- no errors
- `npm run lint` -- clean
- `npm test` -- all suites pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- succeeds

**Manual checks (if no CLI):**
- Device (hitl): see the last task.

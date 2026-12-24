---
title: 'Listener controls playback from Now Playing and the dock card'
type: feature
ticket: 'story-listener-controls-playback-from-now-playing-and-the-dock-card'
created: '2026-12-24'
status: built
baseline_revision: 'dbc8ce51aa50a8dd303c951f001296bd6eb16121'
route: full
route_source: pinned
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E04-REQ-24..E04-REQ-54, INV-3, INV-6, INV-7, INV-9, OKR-2

**Problem:** The dock card only plays, pauses and skips; there is no full-screen player, seek, 30-second jump, shuffle, repeat, speed, backdrop or player states, and the Home continue card does nothing.

**Approach:** Add a Now Playing screen opened from the dock card and the Continue card, driven by NowPlayingStore and PlaybackService (shuffle order, repeat, speed, jump, seek added as commands). Reorder the engine queue through a new port method so shuffle never interrupts audio.

## Boundaries & Constraints

**Always:** INV-3 (nothing starts by itself; speed is applied, not played); INV-6 (labels, adjustable seek bar, controls >= 44pt); INV-7 (rotation keeps audio and position); INV-9 (EXPERIENCE.md wins over the mockup). AD-3: the engine owns order and playhead; the service keeps the original list for shuffle off. AD-4: only `src/adapters/player` imports the audio library. Previous keeps the 3 s rule (AD-12 stays open). Speed 0.5 to 2.0, saved in settings.

**Never:** Queue screen, queue editing, session restore (4.3); heart and "+ Playlist"; equalizer; lock screen changes; new dependencies; recording device results; changing Previous/Next tap rules from 4.1.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-24/25 | Same state, open | Change song from dock card; tap card or Continue card | Card and player show same song, position, play state; tap opens player | None |
| E04-REQ-26/27/28 | Layout, collapse | Portrait, landscape, collapse button or swipe down | Portrait and landscape layouts; collapse keeps playing | None |
| E04-REQ-29/30 | Seek bar | Tap or drag; 2-hour song | Engine seeks; elapsed left, remaining right; h:mm:ss over 1 h | Unknown duration shows --:-- |
| E04-REQ-31/32/34/36 | Long press Next / Previous | Mid-song, near start, 1.5x | One 30 s song-time jump (floor 0:00), cue "+30s" / "-30s", song unchanged | None |
| E04-REQ-33 | Jump past end | Forward jump beyond duration | Goes to next song (last song, repeat off: paused at 0:00) | None |
| E04-REQ-35 | Jump while paused | Paused, long press | Position moves, stays paused | None |
| E04-REQ-37/38 | Card long press, VoiceOver | Long press dock Next; actions list | +30 s; both skip actions offered | None |
| E04-REQ-39/40 | Shuffle on/off | Mid-queue toggle | Current first, rest random without repeats; off restores original order after current; audio uninterrupted | No song: flag kept |
| E04-REQ-41/42/43 | Repeat, indicator | Tap Repeat three times; Next under one | off, all, one (①); red icon plus dot when on; Next goes to next song | None |
| E04-REQ-44 | Repeat all + shuffle wrap | Cycle ends | Reshuffled; first song differs from the last played | One song: repeats it |
| E04-REQ-45/46/47 | Speed | Pick 1.25x; next song; saved 3.0 | Sheet offers six speeds; speed kept and saved; clamped to 2.0 | Bad saved value gives 1x |
| E04-REQ-48/49 | Backdrop | Song change, Reduce Motion off/on | 400 ms crossfade; none with Reduce Motion (no pulse either) | None |
| E04-REQ-50/51/52 | States | No art; file missing; empty queue | Mark tile and file name; dimmed controls plus message; "Nothing playing" with Browse library | None |
| E04-REQ-53/54 | Accessibility | VoiceOver; fontScale 2 | Labels, adjustable seek "x of y"; art shrinks, controls >= 44pt | None |

</frozen-after-approval>

## Code Map

- `src/domain/ports/PlayerEngine.ts`, `src/adapters/player/RntpPlayerEngine.ts`, `test-utils/FakePlayerEngine.ts` -- add `reorder`
- `src/domain/services/PlaybackService.ts`, `NowPlayingStore.ts` -- modes, jump, shuffle, speed
- `src/domain/services/playerFormat.ts` -- new, clock text and spoken position
- `src/ui/shell/AppShell.tsx`, `Dock.tsx`, `src/ui/home/HomeTab.tsx` -- open player, card long press, progress
- `src/ui/player/*` -- new Now Playing screen, seek bar, backdrop, speed sheet
- `src/ui/songs/PulseBars.tsx` -- Reduce Motion

## Tasks & Acceptance

**Execution:**
- [x] `PlayerEngine.ts`, `RntpPlayerEngine.ts`, `FakePlayerEngine.ts` -- `reorder(tracks, currentId)` keeps the active song playing
- [x] `PlaybackService.ts`, `NowPlayingStore.ts`, `src/app/services.ts` -- shuffle, repeat modes, speed (saved), jump, wrap reshuffle
- [x] `src/domain/services/playerFormat.ts` -- time text
- [x] `src/ui/player/` and `AppShell.tsx`, `Dock.tsx`, `HomeTab.tsx`, `PulseBars.tsx` -- screens and wiring
- [x] `__tests__/playerControls.test.ts`, `playerScreen.test.tsx`, updates to existing tests -- every matrix row
- [ ] Device checks (hitl): blur and wash on iPhone 12-class, 1.25x pitch, shuffle gapless, VoiceOver, landscape

**Acceptance Criteria:**
- WHEN the app starts, the system shall not play or load anything.
- WHERE a screen needs audio, it shall use the store and never import the audio library.

## Implementation Notes

- No new dependencies and no gesture library: seek bar and swipe-down use React Native responders and `PanResponder`; the backdrop uses `Image blurRadius`, an `Animated` crossfade (400 ms) and the existing `coverTint` hash for the wash. The "dominant color" is therefore a color derived from the cover path, not extracted from the pixels; a real extraction needs a native module (deferred). The blur, wash and scrim values are untested on a device (story Notes ask for an iPhone 12-class check).
- Port: added `PlayerEngine.reorder(tracks, currentId)` so shuffle on/off reorders the queue around the playing song (AD-3, no gap). The RNTP adapter removes the other tracks and re-adds them around the active one; unverified on a device. If the engine refuses (active song changed), the service falls back to a reload at the same position.
- `PlaybackService` gained `jumpForward/jumpBack`, `setShuffle`, `setRepeat` and `setRate` mirroring into a new `NowPlayingStore` modes snapshot (`getModes/subscribeModes`), `reshuffleWrap` and a native-wrap reshuffle for shuffled repeat all. The service keeps `original` for shuffle off; `setQueue(..., pruned=true)` (rescan prune) keeps the shuffled order and trims `original`. The store's list Shuffle button still just sends a shuffled list; it does not turn the shuffle toggle on.
- Jump: forward past the end calls the Next rules; on the last song with repeat off it stays, paused at 0:00. While paused a jump past the end loads the next song paused. Previous keeps the 3 s rule (AD-12 still open for a human).
- Speed: saved in the settings table under `playback_speed`, clamped on read, applied at start without playing (INV-3) and re-applied after every load. The store clamps too.
- Player is a native `Modal` (slide, rotation allowed) opened from the dock card or the Home Continue card; `HomeTab` now reads live position via `progressFrom`. The dock card gained tap to open, long-press Next, a live progress line and a "+30s" cue. Heart, "+ Playlist" and the queue button are not rendered; `onOpenQueue` is the extension point for story 4.3.
- "File not found" shows when the current library song is `available: false`; the shell's prune normally clears such a song, so this mostly appears for restored sessions (4.3). The Reduce Motion hook also stops the song-row pulse bars.
- Known limits: toggling shuffle within milliseconds of a Next tap can reorder against a stale index (the reorder is queued behind pending navigation). Rapid-tap behaviour of 4.1 is unchanged. Test for the pulse-bar Reduce Motion behaviour was not added (animation loop is not observable in the renderer); the crossfade is tested.
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 34 suites / 387 tests pass, Simulator `xcodebuild ... build` succeeded. Device checks (hitl) not run: blur and wash cost, 1.25x pitch, gapless shuffle reorder, VoiceOver, landscape, swipe-down feel.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 14 findings patched, 5 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| high | patch | Tapping the playing song with shuffle on reloaded the engine and reshuffled (REQ-39); Next right after a shuffle toggle played a different song than the UI showed; reorder's remove/add events were treated as native advances. Shuffle, navigation and reorder now share one ordered path and the service tracks songs by id. |
| medium | patch | Stale progress overwrote a seek and quick jumps used a stale base; a seek to the far right edge ended the song; the jump cue showed when nothing moved. |
| medium | patch | A blank or "0" saved speed gave 0.5x and a late-loading saved speed overwrote a user choice. |
| medium | patch | Skip messages were hidden behind the player modal; speed sheet had no VoiceOver exit; backdrop opacity stuck after a stopped crossfade; landscape right column clipped; seek bar value wording differed from the contract. |
| medium | patch | Fallback reload dropped the speed, a wrapped repeat-all cycle kept the same first song, and the wrap skipped the missing-file check (INV-4). |
| low | patch | Home re-rendered every second while hidden. |
| medium (unverified) | defer | Setting the rate with nothing playing may start playback on some library versions (INV-3); check "paused at launch with a saved 1.25x" on a device. |
| medium (unverified) | defer | A reshuffle cancelled by a newer navigation leaves the engine's native auto-advance on a stale order; echoes after a reorder are suppressed by a 500 ms window only. |
| low | defer | Light covers need a stronger scrim for 4.5:1 text (one fixed scrim today); wash colour is a path hash. Repeat one with a jump past the end differs from natural end. |

## Verification

**Commands:**
- `npx tsc --noEmit` -- no errors
- `npm run lint` -- clean
- `npm test` -- all suites pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- succeeds

**Manual checks (if no CLI):**
- Device (hitl): see the last task.

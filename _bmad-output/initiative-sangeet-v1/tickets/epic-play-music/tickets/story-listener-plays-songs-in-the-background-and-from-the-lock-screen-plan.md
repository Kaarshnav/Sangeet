---
title: 'Listener plays songs in the background and from the lock screen'
type: feature
ticket: 'story-listener-plays-songs-in-the-background-and-from-the-lock-screen'
created: '2026-12-24'
status: built
baseline_revision: 'a964f035a4f71af82b5d8ce0ee996920e389025e'
route: full
route_source: pinned
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md, _bmad-output/ux/now-playing/EXPERIENCE.md, _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, docs/spike-s0-3-playback.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E04-REQ-01..E04-REQ-23, INV-1, INV-3, INV-4, INV-5, INV-7, OKR-2

**Problem:** Tapping a song only changes an in-memory queue; no audio plays, nothing reaches the lock screen, and unplayable files are not handled.

**Approach:** Add a PlayerEngine port (AD-4) with a react-native-track-player adapter and a test fake. A PlaybackService behind it drives NowPlayingStore and the dock card from engine events, and applies the Previous, Next, interruption, skip and failure rules.

## Boundaries & Constraints

**Always:** INV-1 (no network); INV-3 (nothing starts except from a listener action); INV-4 (missing files skipped silently, never queued); INV-5 (unplayable skipped with the message, no crash); INV-7 (audio and position unaffected by rotation). Only `src/adapters/player` imports the audio library (AD-4). The engine owns play order and playhead (AD-3). Previous/Next rules follow the epic Notes (3 s rule, stay paused on last).

**Never:** Build the Now Playing screen, speed/repeat/shuffle controls, dock-card controls beyond Play/Pause/Next (story 4.2), the queue screen or session restore (4.3). Build the AVAudioEngine fallback. Record device results. Make the library choice final: it is unproven on a device.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-01/02/03 | Play from a list | Tap a song in a list of 3 | Engine gets the queue, start index and metadata (title, artist, album, art, duration); engine plays; background mode audio set | Blank tags use display fallbacks |
| E04-REQ-04 | Remote commands | play, pause, next, previous, seek from lock screen or headphones | Same effect as the in-app control | Command with empty queue does nothing |
| E04-REQ-05 | Speed | setRate(1.5) | Engine rate set, clamped 0.5 to 2.0 | Out of range clamped |
| E04-REQ-06/07 | Call interrupts, then ends | Playing; interruption began; ended with shouldResume | Pauses; then resumes | Ended without shouldResume stays paused |
| E04-REQ-08 | Paused before interruption | Paused; began; ended with shouldResume | Stays paused | None |
| E04-REQ-09/10 | Route change | Headphones unplugged; plugged in | Pauses; plug-in does not start | None |
| E04-REQ-11/12/13 | Previous | At 2 s; at 10 s; first song at 2 s | Previous song; restart; 0:00 | None |
| E04-REQ-14/15 | Next | Mid-queue; on last song, repeat off | Next song plays; stays on last, paused | Repeat all wraps to first |
| E04-REQ-16 | Natural end | Last song ends, repeat off | Stays on last, paused at 0:00 | None |
| E04-REQ-17 | Rapid taps | Ten Next taps | Ends on the tenth song after the start | Only the last tap reaches the engine |
| E04-REQ-18, INV-4 | Missing file | Queue song whose file is gone | Skipped, no message | All missing: stops, no crash |
| E04-REQ-19, INV-5 | Unplayable | Song fails | Marked, toast "Couldn't play this file. It may be damaged. Skipped to the next track.", next plays | None |
| E04-REQ-20 | Five in a row | Five failures consecutively | Stops skipping, shows a message | A song that plays resets the count |
| E04-REQ-21 | Only song fails | One-song queue fails | Stops, shows message, no crash | None |
| E04-REQ-22 | Marker | Failed song in a list | Warning icon and spoken label | In memory for the session |
| E04-REQ-23 | DRM M4A | Engine error typed protected | Message says the file is protected | None |
| INV-3 | Launch | Services created | Nothing loaded, nothing plays | None |

</frozen-after-approval>

## Code Map

- `src/domain/services/NowPlayingStore.ts` -- UI state; gains command delegation and engine mirroring
- `src/app/services.ts` -- composition root; wires engine and service
- `src/adapters/player/SpikePlayer.ts`, `src/spikes/PlaybackSpike.tsx`, `index.js` -- spike code to replace
- `src/ui/songs/SongRow.tsx`, `src/ui/AppRoot.tsx` -- marker, toast
- `ios/Sangeet/Info.plist` -- already has UIBackgroundModes audio (plist test exists)
- `__tests__/nowPlayingStore.test.ts`, `test-utils/fakes.ts` -- conventions

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/ports/PlayerEngine.ts` -- port, events, track type, `audioProcessing` slot
- [x] `src/adapters/player/RntpPlayerEngine.ts` -- track-player adapter, event normalisation, remote registration
- [x] `src/adapters/player/SpikePlayer.ts`, `src/spikes/PlaybackSpike.tsx`, `index.js` -- thin harness over the adapter; real service registration
- [x] `src/domain/services/PlaybackService.ts`, `playbackSignals.ts` -- rules, failure handling, notices, marker set
- [x] `src/domain/services/NowPlayingStore.ts` -- delegate to service, mirror engine state and progress
- [x] `src/app/services.ts`, `src/adapters/files/NativeFileSystem.ts` -- wiring, documents path
- [x] `src/ui/songs/UnplayableContext.tsx`, `SongRow.tsx`, `src/ui/shell/PlaybackToast.tsx`, `AppRoot.tsx` -- marker and toast
- [x] `test-utils/FakePlayerEngine.ts`, `__tests__/playbackService.test.ts`, `rntpEngine.test.ts`, `playbackUi.test.tsx`, `engineBoundary.test.ts` -- every matrix row
- [ ] Device checks (hitl): MP3/M4A/FLAC lock screen, 1.5x, calls, headphones, 2-hour memory run

**Acceptance Criteria:**
- E04-REQ-01..23: WHEN each matrix state occurs, the system shall show the listed behavior.
- WHEN the app starts, the system shall not play or load anything.
- WHERE a screen needs audio, it shall use the store or service and never import the audio library.

## Implementation Notes

- No new dependencies; Info.plist already had `UIBackgroundModes` audio (plist test covers it), so it was not changed.
- **Library unproven on a device.** Everything audio-library specific is in `src/adapters/player/RntpPlayerEngine.ts` (react-native-track-player 4.1.2); `engineBoundary.test.ts` enforces that nothing else imports it. FLAC, pitch-preserved speed, lock-screen progress at 1.5x (E04-REQ-05), unplug pause (E04-REQ-09) and interruption resume were not run on a device. No device result is recorded; the AVAudioEngine fallback was not built.
- Port additions beyond AD-4's list: a `remote` event (lock-screen, Control Center, headphone commands normalised by the engine) and `interruption` phases `route-lost` / `route-available`. The adapter does not emit route events yet: on iOS the library does not expose route changes, so unplug relies on AVPlayer pausing itself (the service follows an unrequested `paused` state). If the device run shows it does not, add a native route observer inside the adapter.
- `NowPlayingStore` keeps its UI API. `attach(commands)` makes it forward `setQueue/play/toggle/next/previous` to `PlaybackService`; `mirror` and `mirrorProgress` copy engine state back. Without a service (screen tests) it behaves as before. Progress has its own subscription so lists do not re-render each second. Dock Next and Play/Pause now drive audio; Previous exists on the store and service for story 4.2 (no dock button).
- Rapid taps: the index moves at once for the screens, and a token lets only the newest navigation reach the engine; stale engine track-changed events during pending commands are ignored.
- Missing files are detected by a `statFile` check before playing or skipping (silent skip, INV-4), and again when the engine reports an error (file vanished during native advance). Present-but-failing files are marked, counted (limit 5, reset by any progress above 0), and skipped with the message.
- Message copy for the loop stop and the protected file is written by the builder (no designed copy); see `playbackSignals.ts`. DRM detection is a text match on the library's error code and message, to be confirmed on a device with a real protected M4A.
- Unplayable marker is in memory for the session (no migration); persisting it is a possible follow-up. Whole queues are loaded into the engine at once: a 5,000-song queue should be checked on device (queue story 4.3).
- Spike code: `SpikePlayer.ts` is now a thin Debug-harness wrapper over the real adapter; `index.js` registers the real playback service in all builds. The `PlaybackSpike` harness is unchanged. Not done: the two-hour memory run (hitl).
- Results: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 32 suites pass, Simulator build succeeded.
- Not verified here (device, hitl): background and lock-screen playback of MP3/M4A/FLAC, lock-screen metadata, 1.5x progress, headphone buttons, calls, unplug, corrupt and DRM file handling, two-hour memory record.
- **Open decision for a human (AD-12 conflict):** the architecture spine's AD-12 says Previous always goes to the previous track with no 3-second rule, wraps to the last track on the first song, and Next on the last song wraps to the first whatever the repeat mode. The story, epic Notes, plan and code follow the UX contract instead: Previous within 3 s goes back and after 3 s restarts, Previous on the first song goes to 0:00, and Next on the last song stays paused (wrap only with repeat all). Behaviour was not changed; the spine needs an update or a ruling.
- Review fixes: the adapter reads the real iOS error payloads (`playback-state` carries `{code,message}`, `playback-error` only `{error: string}`) and blames the track named by the last track-changed event. The service checks staleness before counting failures, ignores duplicate errors, resets the failure count after the stop and on listener actions, filters engine track steps while a load or skip is in flight, ignores echoes of its own pause, remembers recent playback for interruptions that follow an unrequested pause, handles the queue end once per song, and resets position and progress for a new queue. Only load, skip and play failures show the damaged-file message; seek, rate and repeat failures keep state silently. A zero tag duration is no longer sent to the engine.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 10 findings patched, 6 deferred or rejected, 1 open decision for a human.

| Verdict | Route | Finding and evidence |
|---|---|---|
| high | patch | Protected-file detection could never work on iOS: `PlaybackError` carries only `{error}` and `{code,message}` arrives in the failed state payload (REQ-23); adapter now reads the real shapes. |
| medium | patch | Stale or duplicate errors inflated the five-in-a-row count and the wrong song could be blamed; staleness checked first, track id carried on the error, count reset after the stop and on user navigation. |
| medium | patch | Intermediate engine track events reverted the store and a real advance during an unrelated command was dropped; resynced. |
| medium | patch | A late paused echo desynced play state after a quick pause then play; paused before an interruption blocked resume (REQ-07); fixed. |
| medium | patch | Duplicate end-of-queue events cancelled user taps; a new queue kept the old song's progress (REQ-11); fixed. |
| medium | patch | A failed seek, rate or repeat showed the damaged-file toast and stopped playback; only load, skip and play failures count now. Zero tag duration is no longer sent to the lock screen (REQ-03). |
| human | open | AD-12 (Previous always goes back and wraps; Next on the last song wraps) conflicts with the story's 3 s rule and stay-paused-on-last. The code follows the story. |
| medium | defer | Unplug pause (REQ-09) relies on AVPlayer pausing itself; the adapter never emits route-lost. Add a route observer if the device run shows it does not pause. |
| medium | defer | The whole queue loads into the engine on every context change (audible gap, 5,000-song cost); the command chain is serial so one slow load delays lock-screen commands. |
| low | defer | Debug harness shares the production engine and handles remote commands twice in Debug only; Next with repeat all does not wrap to earlier songs when everything ahead is missing. |

## Design Notes

Store owns UI state; the service attaches to it. Store actions call `commands.setQueue/play/toggle/next`; the service calls `store.mirror` from engine events. Rapid taps update the index at once; a token lets only the last navigation reach the engine.

## Verification

**Commands:**
- `npx tsc --noEmit` -- no errors
- `npm run lint` -- clean
- `npm test` -- all suites pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- succeeds

**Manual checks (if no CLI):**
- Device (hitl): lock screen, headphones, calls, 1.5x progress, corrupt file, two-hour memory record.

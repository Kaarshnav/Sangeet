# Spike S0.3: background playback

**Status: pending device run.** No iPhone and no signing identity were available when the harness was built, so no result below has been measured. Do not mark a row "pass" without device evidence. Fill the tables on a physical iPhone (ideally an iPhone 12-class device) and record the iOS version.

- Harness: `src/spikes/PlaybackSpike.tsx` (Debug build only, "Playback" tab)
- Library under test: react-native-track-player 4.1.2 (provisional, see AD-4 in the architecture spine)
- Device: _pending_
- iOS version: _pending_
- Date: _pending_
- Tester: _pending_

How to run: generate the test set (`node scripts/generate-test-set.mjs --out <dir>`, needs ffmpeg, see README), copy test files into the app's Documents folder via Files (see README), launch a Debug build on the iPhone, open the Playback tab, tap a file, then work through the checks.

## Result per format

Use `pass`, `fail` or `n/a`, and add a note for anything odd. Everything starts as `pending`.

| Check | MP3 | M4A | FLAC |
|---|---|---|---|
| Plays with screen on | pending | pending | pending |
| Keeps playing with screen locked / app in background | pending | pending | pending |
| Lock-screen title, artist, art shown | pending | pending | pending |
| Lock-screen play, pause, next, previous, seek | pending | pending | pending |
| Placeholder art when file has no embedded art | pending | pending | pending |
| Speed 0.5x: pitch preserved, no crackle | pending | pending | pending |
| Speed 2.0x: pitch preserved, no crackle | pending | pending | pending |
| Lock-screen progress stays correct at 0.5x and 2.0x | pending | pending | pending |
| Seek to very start and very end | pending | pending | pending |
| Seek in variable bit-rate file (MP3 only) | pending | n/a | n/a |
| Silent switch on: music still plays | pending | pending | pending |
| Resume from lock screen after 30+ minutes paused | pending | pending | pending |
| Files app: "Open Files" shows the Sangeet folder and the copied files | pending | pending | pending |
| Corrupt or zero-byte file: skipped with a message, no crash | pending | pending | pending |

## Interruptions and routes (any format)

| Scenario | Result | Notes |
|---|---|---|
| Phone call arrives, then ends | pending | |
| Siri used | pending | |
| Alarm rings | pending | |
| Another app uses the microphone | pending | |
| Bluetooth headphones connect / disconnect | pending | |
| Car stereo | pending | |
| AirPlay | pending | |
| Wired headphones (Lightning or USB-C adapter) | pending | |
| Long press jump of 30 s exists on the lock screen | pending | Expected: no (AD-12, app UI only) |

## Verdict

_pending_. Decision to record: keep react-native-track-player, or build the small AVAudioEngine adapter named as the v1 fallback in the architecture spine. If FLAC, pitch-preserving speed or lock-screen sync fail, amend AD-4 in place.

## Build notes (from the harness build, not from a device)

- Fill in whether react-native-track-player built on React Native 0.89.1 (see README, "Pinned versions").
- The harness sets the pitch algorithm to Music on each track and shows it in the Playback tab and log. This is a setting, not a device result.

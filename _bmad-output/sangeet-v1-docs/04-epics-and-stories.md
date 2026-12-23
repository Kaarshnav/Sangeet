# Sangeet — Epics and User Stories (v1)

Status: Draft v1. Derived from [02-requirements.md](02-requirements.md). Priorities: **M** must, **S** should, **C** could. Estimates are not included; the team sizes the stories.

**Edge cases:** every story here must also satisfy the edge cases listed under the same story ID in [05-story-edge-cases.md](05-story-edge-cases.md), including its cross-cutting cases (XC-1 to XC-10). That file also proposes two new stories (S7.6, S7.7) and lists extra decisions needed.

Conventions
- "As a listener" means an iPhone user who owns local music files.
- Each story lists the requirements it covers (FR / NFR IDs).
- Acceptance criteria (AC) are written as testable statements. Playback behaviour must be tested on a real iPhone, not only the Simulator.
- Build order: E0 → E1 → E2 → E3 → E4 → E5 → E6 → E7 → E8. E0 comes first because it decides the libraries.

---

## E0 — Project setup and technical spike
Goal: a running app skeleton and proof that the risky audio parts work, before building screens.

**S0.1 Scaffold the project (M)** — NFR-02, NFR-03
As a developer, I want a bare React Native CLI TypeScript project that builds for iOS so the team has a base.
- AC: The app builds and launches on an iPhone 12-class device and the Simulator.
- AC: TypeScript strict mode is on. Lint and format tools are configured.
- AC: The iOS deployment target is recorded in the README and covers iPhone 12.
- AC: Versions of React Native and key libraries are pinned.

**S0.2 Expose the Documents folder in Files (M)** — FR-01
As a listener, I want to see Sangeet in the Files app so I can copy music into it.
- AC: After install, *On My iPhone → Sangeet* exists in the Files app.
- AC: Files copied there are visible to the app's code.

**S0.3 Spike: background playback and lock-screen controls (M)** — FR-20, FR-24, FR-25, FR-26, R1
As a developer, I want to prove playback works in the background so we choose the audio library with evidence.
- AC: An MP3, an M4A and a FLAC file each play on a real iPhone.
- AC: Audio continues with the screen locked and after switching apps.
- AC: Lock screen and Control Center show title, artist, art, and play/pause/next/previous work. Headphone buttons work.
- AC: A phone call or another app's audio pauses playback and it resumes sensibly.
- AC: Speed change (0.5x to 2.0x) keeps the pitch natural.
- AC: A short written result lists what worked, what did not, and the chosen library.

**S0.4 Spike: scan and tag reading on a large library (M)** — FR-02, FR-11, NFR-04, R3
As a developer, I want to test tag reading on 1,000 files so we know it is fast enough.
- AC: 1,000 mixed files are scanned. Time taken and UI responsiveness are recorded.
- AC: Title, artist, album, track number and embedded art are read for MP3, M4A and FLAC.
- AC: The chosen tag-reading approach is written down.

**S0.5 Set up the local database (M)** — NFR-06, NFR-05
As a developer, I want a local database with a schema for tracks, playlists, favourites and recents.
- AC: Data survives app restart.
- AC: Track paths are stored relative to `Documents`.
- AC: Schema changes use versioned migrations so updates keep user data.

---

## E1 — Library scanning and the empty state
Goal: the app finds the user's music and tells new users how to add it.

**S1.1 Scan on launch and on return to foreground (M)** — FR-02, NFR-04
As a listener, I want new files to appear without any manual step.
- AC: Given files are copied into the folder, when the app is opened or returns to the foreground, then they appear in the library.
- AC: Subfolders are included. Only MP3, M4A and FLAC are added.
- AC: Cached tracks show immediately. The scan updates in the background and does not block the UI.

**S1.2 Handle removed and renamed files (M)** — FR-03
As a listener, I want deleted files to disappear so the library stays correct.
- AC: A file deleted in the Files app is removed from the library on the next scan.
- AC: It is removed from favourites and recents. In playlists it stays as "Unavailable" (see S5.5). No crash. **[Decided]**
- AC: A moved or renamed file is treated as deleted plus new, and its playlist and favourite links are lost. **[Decided]** This behaviour is documented in the app help.

**S1.3 Read tags and album art (M)** — FR-11
As a listener, I want to see proper titles, artists and artwork.
- AC: Title, artist, album, track number and art are read from tags.
- AC: A file with no tags shows the file name as the title and "Unknown artist" and "Unknown album".
- AC: A damaged file is skipped and does not crash the scan (NFR-07).

**S1.4 Empty-state screen (M)** — FR-04, R4, R6
As a first-time listener, I want to be told how to add music.
- AC: With no tracks, the library shows steps for adding music through the Files app, AirDrop and Finder.
- AC: It lists the supported formats: MP3, M4A, FLAC.
- AC: A button opens the Files app, if iOS allows. **[Verify]** If not, the text explains where to go.
- AC: The screen disappears once at least one track exists.

**S1.5 Receive files via "Open in…" and AirDrop (S)** — FR-05
As a listener, I want to send a song to Sangeet from another app.
- AC: Choosing Sangeet as the target copies the file into `Documents` and adds it to the library.
- AC: If a file with the same name exists, the user is not left with a silent overwrite.

---

## E2 — Library browsing
Goal: browse music in a Samsung Music-style layout.

**S2.1 App shell, navigation tabs and theme (M)** — FR-50, FR-51, FR-52
As a listener, I want a clear layout with tabs for the library.
- AC: Tabs for Tracks, Albums, Artists, Folders and Playlists. Layout inspired by Samsung Music.
- AC: No Samsung name, logo, icon or font is used. The app is named Sangeet.
- AC: Dark and light mode follow the system setting.
- AC: The app works in portrait and landscape on iPhone. **[Decided]** Every screen, the mini-player and the full-screen player have a usable landscape layout. Rotation during playback does not interrupt audio or lose position.
- AC: The app targets iPhone only. **[Decided]** The iPad device family is not enabled, so no iPad layouts are built.

**S2.2 Tracks list (M)** — FR-10
- AC: All tracks are shown in a scrolling list with art, title, artist and duration.
- AC: A list of 1,000 tracks scrolls smoothly.
- AC: Tapping a track starts playback with the list as the queue.

**S2.3 Albums and album detail (M)** — FR-10
- AC: Albums appear in a grid or list with art.
- AC: Opening an album shows its tracks in track-number order, with play and shuffle buttons.

**S2.4 Artists and artist detail (M)** — FR-10
- AC: Artists are listed with a track and album count.
- AC: Opening an artist shows their albums and tracks.

**S2.5 Folders browser (M)** — FR-10
- AC: The folder structure of `Documents` can be browsed. Tapping a track plays it.

**S2.6 Search (S)** — FR-12
- AC: Typing filters tracks, albums and artists. Results update as the user types.
- AC: No results shows a clear message.

**S2.7 Sort tracks (S)** — FR-13
- AC: Sort by title, artist and date added, ascending or descending. The choice is remembered.

**S2.8 Genres tab (C)** — FR-14
- AC: Tracks are grouped by genre tag. Missing genre goes under "Unknown".

---

## E3 — Core playback
Goal: reliable playback that works with the screen locked.

**S3.1 Basic playback controls (M)** — FR-20
- AC: Play, pause, next, previous and seek work for MP3, M4A and FLAC.
- AC: Next at the end of the queue and previous at the start behave consistently (documented).

**S3.2 Background playback (M)** — FR-24
- AC: Audio continues with the screen locked and when the app is in the background.

**S3.3 Lock screen, Control Center and headphone controls (M)** — FR-25
- AC: Title, artist, art, progress and working controls are shown.
- AC: Headphone and Bluetooth buttons play, pause and skip.
- Note: the iOS lock screen and Control Center use Apple's own media widget. Its layout and buttons cannot be redesigned, so it will not look like the Samsung/Spotify lock screen. The app can only supply title, artist, art and progress, and choose which commands are available (for example next/previous track, or skip-by-seconds). iOS decides how to show them, and a long press on the lock-screen buttons is not customisable. The 30-second long-press jump therefore works inside the app only. **[Verify]**

**S3.4 Handle interruptions (M)** — FR-26
- AC: Calls and other audio pause playback. It resumes when the interruption ends, if it was playing before.
- AC: Unplugging headphones pauses playback.

**S3.5 Mini-player (M)** — FR-27
- AC: A mini-player with art, title and play/pause shows on library screens while a track is loaded.
- AC: Tapping it opens the full-screen player.

**S3.6 Full-screen player (M)** — FR-20
- AC: Shows large art, title, artist, a seek bar with elapsed and remaining time, and all controls.

**S3.7 Restore the last session (M)** — FR-32 **[Decided]**
- AC: After the app is closed, killed or the phone restarts, reopening shows the last track at the last position, paused, in the mini-player.
- AC: The queue, shuffle, repeat and speed settings are restored too. (Equalizer settings will be added when E9 is built in v2.)
- AC: Playback never starts by itself on launch.
- AC: Position is saved regularly during playback (for example every few seconds) and on pause and background, so a kill loses at most a few seconds.

**S3.9 Next and previous with 30-second jump (M)** — FR-31 **[Decided]**
- AC: There is one Previous and one Next button, using skip-track icons as in Samsung and Spotify players.
- AC: A single tap on Next plays the next track. A single tap on Previous plays the previous track (or restarts the current one, see edge cases).
- AC: A long press on Next jumps forward 30 seconds in the current track. A long press on Previous jumps back 30 seconds. One long press is one jump.
- AC: If a forward jump would go past the end of the track, go to the next track. A backward jump past the start goes to 0:00.
- AC: The user gets a small visual cue after a jump (for example "+30s"), and VoiceOver gets custom actions ("Skip forward 30 seconds", "Skip back 30 seconds").
- AC: The long press works in the full-screen player and the mini-player (if it has these buttons). The iOS lock screen is controlled by iOS, see the note in S3.3.

**S3.8 Handle unplayable files (M)** — NFR-07
- AC: A file that fails to play is skipped, playback continues with the next track and a short message is shown. No crash.

---

## E4 — Shuffle, repeat, speed and queue
**S4.1 Shuffle (M)** — FR-21
- AC: Shuffle on plays the queue in random order without repeating a track until all are played.
- AC: Turning shuffle off keeps the current track playing.

**S4.2 Repeat modes (M)** — FR-22
- AC: Off, repeat all and repeat one work and the current state is visible.

**S4.3 Playback speed (M)** — FR-23
- AC: The user can set speed from 0.5x to 2.0x (range is an assumption). Pitch stays natural.
- AC: The chosen speed is shown in the player and persists across tracks.

**S4.4 Play queue view (S)** — FR-28
- AC: The user can see upcoming tracks, reorder them, remove one, and add a track ("Play next", "Add to queue").

**S4.5 Sleep timer (C)** — FR-29
- AC: The user sets a timer (for example 15, 30, 60 minutes). Playback stops when it ends.

**S4.6 Gapless playback (C)** — FR-30
- AC: Consecutive tracks on an album play without an audible gap. **[Verify if the chosen library supports it]**

---

## E5 — Playlists
**S5.1 Create, rename, delete playlists (M)** — FR-40
- AC: No limit on the number of playlists. The list stays usable with 50 and with several hundred.
- AC: Deleting asks for confirmation. Playlist names must not be empty.

**S5.2 Add and remove tracks (M)** — FR-41
- AC: "Add to playlist" is available from any track. The user can choose an existing playlist or create a new one.
- AC: The same track can be in many playlists, but only once in any one playlist. **[Decided]** Trying to add a track that is already in the playlist is blocked, with a short message ("Already in this playlist"). When adding many tracks at once, the ones already there are skipped and the user is told how many were added.

**S5.3 Reorder tracks in a playlist (M)** — FR-41
- AC: Drag to reorder. The order persists.

**S5.4 Play and shuffle a playlist (M)** — FR-21, FR-40
- AC: Play and Shuffle buttons start the playlist.

**S5.5 Playlists survive file changes and updates (M)** — FR-03, FR-44, NFR-05
- AC: Playlists persist across restarts and app updates.
- AC: If a track's file is gone, the entry stays in the playlist and is shown greyed out as "Unavailable". **[Decided]** It is skipped during playback. The user can remove it manually. If the file comes back at the same path, the entry becomes playable again.
- AC: If a file is renamed or moved, it counts as a new track and the old playlist entry stays "Unavailable". **[Decided]** Playlist and favourite links are not carried over to the renamed file. This limitation is mentioned in Settings/About help text.

---

## E6 — Favourites and recently played
**S6.1 Favourite a track (M)** — FR-42
- AC: A heart control is on the full-screen player and in track menus. State is shown consistently everywhere.

**S6.2 Favourites list (M)** — FR-42
- AC: A Favourites list shows all favourite tracks with play and shuffle.

**S6.3 Recently played (M)** — FR-43
- AC: A track is added to the top once it has played for a minimum time. **[Decided: last-in-first-out; the minimum is 5 seconds of playback, kept in one constant]** Playing a track again moves it to the top without a duplicate.
- AC: The list holds 100 tracks, drops the oldest, and has a clear-history option.

---

## E7 — Quality and release readiness
**S7.1 Accessibility (S)** — NFR-08
- AC: VoiceOver reads all controls. Text follows Dynamic Type. Touch targets are large enough.

**S7.2 Offline and privacy check (M)** — NFR-01
- AC: The app makes no network requests (verified). It has no ad or analytics SDKs.
- AC: The App Privacy details can state "Data not collected".

**S7.3 Performance check with a large library (M)** — NFR-04
- AC: With 5,000 tracks, startup, scrolling and search stay responsive. Results are recorded.

**S7.4 Test pass on real devices (M)**
- AC: A written test pass on at least one iPhone 12-class device covers background playback, interruptions, lock-screen controls and the first-run flow with a user who has never seen the app (R4).

**S7.5 App icon, launch screen and branding (M)** — FR-51, R5
- AC: Original Sangeet icon and launch screen. No Samsung assets.

---

## E9 — Equalizer (**v2, not part of the v1 build**)
Goal: a Samsung-style equalizer with presets, applied to all playback. **[Decided: moved to v2]** Do not build in v1. Kept here for planning. Depends on the audio engine choice (R9).

**S9.1 Equalizer audio engine (M)** — FR-65
- AC: An equalizer processes audio for MP3, M4A and FLAC, including with background playback, screen lock, speed change and shuffle.
- AC: No clipping or distortion at maximum boost (headroom or limiter).
- AC: Turning the equalizer on or off does not stop or restart the track, and has no loud pop.

**S9.2 Equalizer screen with bands (M)** — FR-60, FR-61
- AC: On/off switch and sliders per band (5 recommended) with a visible gain range (for example -12 dB to +12 dB).
- AC: Reachable from the full-screen player and from Settings. Works in portrait and landscape.
- AC: VoiceOver can adjust each slider.

**S9.3 Presets including Bass mode (M)** — FR-62
- AC: Presets: Normal, Bass boost, Treble boost, Vocal, Pop, Rock, Jazz, Classical, Dance (list to be confirmed).
- AC: Choosing a preset moves the sliders to it. Moving a slider manually shows the preset as "Custom".

**S9.4 Reset (M)** — FR-63
- AC: Reset returns all bands to flat and the preset to Normal.

**S9.5 Persist the setting (M)** — FR-64
- AC: The setting survives track changes, app restarts and updates, and is applied again on restore (S3.7).

**S9.6 Custom presets (C)** — FR-66
- AC: The user can save the current sliders as a named preset, rename and delete it.

---

## E8 — Release preparation (later)
Not part of the first build. Listed so it is not forgotten.
- **S8.1** Apple Developer account, bundle ID, signing, TestFlight build.
- **S8.2** App Store listing: description, screenshots, supported formats stated, privacy details, review against Apple's guidelines on copycat apps (R5).
- **S8.3** Decide pricing (open question in the brief).
- **S8.4** Competitor check (R8). Better done before this point.

---

## Decisions made
- **D1** A playlist entry whose file is gone stays in the playlist, shown as "Unavailable" (S5.5).
- **D2** A renamed or moved file is a new track. Playlist and favourite links are lost (S1.2).
- **D3** A track cannot appear twice in the same playlist. It can be in many playlists (S5.2).
- **D4** The app supports portrait and landscape on iPhone. iPad is not targeted (S2.1).

- **D5** Recently played is last-in-first-out: newest on top, no duplicates, cap 100 (S6.3). The 100 cap was in the same question as the speed range, and I took "yes" to cover both.
- **D6** Speed range is 0.5x to 2.0x (S4.3).
- **D7** Session restore is in v1 (S3.7).
- **D8** The equalizer is moved to v2 (E9). For v1, keep playback behind one internal interface so an equalizer can be added later (R9).
- **D9** One Previous and one Next button. Tap = next or previous track. Long press = jump 30 seconds forward or back (S3.9).
- **D10** A track counts as "recently played" after 5 seconds of playback, so quick skipping doesn't fill the list (S6.3). Keep the value in one constant (`RECENT_MIN_PLAY_SECONDS`).

## Open questions (new)
- None right now.

## Older decisions still needed

## Coverage check
Every Must requirement in 02-requirements.md maps to at least one story: FR-01→S0.2, FR-02→S1.1, FR-03→S1.2/S5.5, FR-04→S1.4, FR-10→S2.2–2.5, FR-11→S1.3, FR-20→S3.1/S3.6, FR-21→S4.1, FR-22→S4.2, FR-23→S4.3, FR-24→S3.2, FR-25→S3.3, FR-26→S3.4, FR-27→S3.5, FR-40→S5.1, FR-41→S5.2/S5.3, FR-42→S6.1/S6.2, FR-43→S6.3, FR-44→S5.5, FR-50/51→S2.1, NFR-01→S7.2, NFR-04→S1.1/S7.3, NFR-05→S0.5, NFR-06→S0.5, NFR-07→S1.3/S3.8.

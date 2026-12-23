# Sangeet — Edge Cases and Refinements per Story

Status: Draft v1. Companion to [04-epics-and-stories.md](04-epics-and-stories.md). Read both together: the story gives the goal and base acceptance criteria (AC), this file adds the edge cases (EC) that each story must also handle. Each EC should become a test case.

Items tagged **[Decision]** need a product-owner answer. Items tagged **[Verify]** are iOS or library behaviour from the analyst's memory and must be checked on a real device.

---

## Cross-cutting edge cases (apply to every story)
- **XC-1 File names:** Unicode, emoji, very long names, names with spaces, and names that differ only in letter case. Hindi, Chinese and accented titles must display correctly.
- **XC-2 Files that look right but are not:** wrong extension (an .mp3 that is really a video or text file), zero-byte files, truncated downloads, DRM-protected M4A files bought from the iTunes Store (cannot be played by the app). Never crash, never block the queue.
- **XC-3 Very large files:** a 2-hour DJ mix or audiobook (hundreds of MB). Scanning, seeking and memory use must stay fine.
- **XC-4 Very large libraries:** 5,000+ tracks, 500+ albums, and one folder with 2,000 files.
- **XC-5 App lifecycle:** app killed by iOS in the background, force-quit by the user, device restart, low memory warning. State must recover without data loss.
- **XC-6 Device state:** storage full, Low Power Mode, Airplane Mode (should change nothing), device locked while a scan runs, first launch after an update.
- **XC-7 Time and locale:** device language, right-to-left languages, date and number formats, 24-hour clock. Sorting must respect the locale (accents, "The" prefix is a **[Decision]**).
- **XC-8 Text size and accessibility:** largest Dynamic Type size, VoiceOver on, Reduce Motion on, small phone screen (iPhone 12 mini-size layouts are not required, but nothing may be unreachable on iPhone 12).
- **XC-9 Concurrency:** the user taps buttons rapidly (next, next, next), or changes data while a scan runs. No duplicate entries, no wrong track shown.
- **XC-10 Empty values:** zero tracks, one track, one playlist with zero tracks, an album with one track, a track with zero duration.

---

## E0 — Project setup and spikes

### S0.1 Scaffold
- EC: The project builds from a clean clone with only the README steps. Missing Xcode, CocoaPods or Node versions give clear instructions.
- EC: A dependency has no iOS support for the pinned React Native version. Record it and pick an alternative.
- EC: The app runs on a physical iPhone, not only the Simulator, and on the oldest supported iOS version. **[Verify]**

### S0.2 Documents folder in Files
- EC: The folder does not appear until the app has been launched once. Document this for testers. **[Verify]**
- EC: If the folder is empty, it may not show. Create a placeholder or a small readme file if needed. **[Verify]**
- EC: Users cannot see the app's folder if the Info.plist keys are missing in the release build. Check both debug and release builds.
- EC: Files copied while the app is running appear without a restart (covered by S1.1).
- EC: Deleting the app deletes the files in `Documents`. The app should warn about this somewhere (see S7.6 below).

### S0.3 Spike: background playback
- EC: Playback while another app uses the microphone, a call comes in, Siri is used, or an alarm rings.
- EC: Bluetooth headphones connect and disconnect, a car stereo, AirPlay, wired headphones with Lightning or USB-C adapter.
- EC: App is suspended for a long time (30+ minutes) while paused, then resumed from the lock screen.
- EC: Speed 0.5x and 2.0x on MP3, M4A and FLAC. Check pitch and any crackle.
- EC: Seek to the very end and the very start. Seek in a variable bit-rate MP3 (can be imprecise). **[Verify]**
- EC: Lock-screen art for files with no embedded art (show a placeholder).
- EC: Silent switch on: music must still play.
- EC: Record the result per format, not only overall.

### S0.4 Spike: scan and tags
- EC: Tags in different encodings (ID3v1, ID3v2.3, ID3v2.4, Latin-1, UTF-16, MP4 atoms, Vorbis comments in FLAC). Garbled text such as "Ã©" must be caught.
- EC: Embedded art that is huge (10 MB), corrupt, or in an unusual format. Resize and cache art, never keep full images in memory for a long list.
- EC: Files with duplicate content in different folders.
- EC: Tracks with a total-duration mismatch between the tag and the real audio.
- EC: Measure memory use, not only time.

### S0.5 Database
- EC: Migration from version N to N+1 with existing user data. Test with real old data.
- EC: A crash in the middle of a write. Data must not be half-written (use transactions).
- EC: The database file is damaged. The app rebuilds the library by rescanning, and tells the user that playlists could not be recovered. **[Decision]** whether to keep an automatic backup copy.
- EC: Same relative path in different letter case (iOS file system is case-insensitive by default). **[Verify]**

---

## E1 — Library scanning and the empty state

### S1.1 Scan
- EC: A scan starts while a previous scan is still running. Do not run two at once; queue one more.
- EC: The user leaves the app mid-scan. The scan pauses or finishes safely, and the next launch continues cleanly.
- EC: Files still being copied in (partial files). Ignore files whose size is still changing, or whose tags cannot be read, and retry on the next scan.
- EC: Hidden files and folders (names starting with a dot, `.DS_Store`, `._song.mp3` created by macOS). Must be ignored. This one is very common with Finder transfers.
- EC: Symbolic links or loops in folders. Do not loop forever.
- EC: A folder nested 20 levels deep.
- EC: Files in the folder from an iCloud-backed location that are not downloaded yet. **[Verify]** Treat as unavailable and do not hang.
- EC: A file whose content changed but whose name did not (user replaced it). Detect by modified date or size and re-read tags.
- EC: Two files with identical tags. Both show. Do not merge them silently.
- EC: Scan shows progress only when it takes longer than about 1 second, to avoid flicker.

### S1.2 Removed and renamed files
- EC: The track being played is deleted while playing. Playback of the buffered song may end, and it must not crash the queue. Skip to the next track. Decide whether to continue playing what is already loaded. **[Decision]**
- EC: The track is in the current queue but not yet played, and gets deleted. Skip it silently when reached.
- EC: A whole folder is deleted.
- EC: A file is renamed. It looks like a delete plus an add, so playlist membership and favourite status are lost. **[Decided]** Accept the loss, no fingerprint matching. The old playlist entry shows "Unavailable". Document the limitation in the app help.
- EC: The user deletes everything. The empty state appears again, and the mini-player disappears.
- EC: The file returns later (copied back). Favourite and playlist membership are restored only if the library kept the record (see S5.5 decision).

### S1.3 Tags and art
- EC: Missing only some tags (title but no artist). Fill individually, not all or nothing.
- EC: Artist tag differs by spelling or case across an album ("A.R. Rahman" vs "AR Rahman"). Use the "album artist" tag for grouping where it exists. **[Decision]** how to merge.
- EC: Albums with the same name by different artists (for example "Greatest Hits"). Group by album plus album artist, not name alone.
- EC: Compilation albums with many artists.
- EC: Track number written as "3/12". Disc numbers for multi-disc albums, so sort by disc and then track.
- EC: Very long titles. Truncate in lists, wrap in the full-screen player.
- EC: Tags change after a rescan (user edited tags elsewhere). The library updates.

### S1.4 Empty state
- EC: First launch, no files, no Files folder visible yet.
- EC: Files exist but all are unsupported formats (for example only OGG). Say "No supported music found" and list formats. This is different from "no files".
- EC: Files exist but the scan has not finished. Show "Scanning…" rather than the empty state.
- EC: Small screen or large text. The instructions must still be readable and scrollable.
- EC: User deletes all music later. The empty state returns.
- EC: The button that opens Files fails or is not allowed. Fall back to text. **[Verify]**

### S1.5 Open in… and AirDrop
- EC: Same file name already exists. Offer "Keep both" (rename with a number) or "Replace". Never overwrite silently. **[Decision]** default.
- EC: Several files received at once (batch AirDrop of 100 songs). Process without freezing, show progress.
- EC: A non-audio or unsupported file is sent. Show a clear message, and do not copy it.
- EC: Storage full during copy. Show an error and remove the partial file.
- EC: The app is closed when the file arrives (cold start by "Open in…"). The file is imported and the library is shown, not the player screen by mistake.
- EC: The incoming file is in a protected location that needs security-scoped access. Start and stop access correctly. **[Verify]**

---

## E2 — Library browsing

### S2.1 Shell, tabs and theme
- EC: Switching tabs keeps each tab's scroll position.
- EC: Changing system dark/light mode while the app is open updates at once.
- EC: Rotating the device **[Decided: portrait and landscape both supported]**. Test every screen in both. Rotation during playback or while dragging the seek bar or a playlist item does not break audio, lose position or reset scroll.
- EC: Landscape on the smallest supported screen: the mini-player, full-screen player controls and seek bar stay reachable. The full-screen player may need a two-column layout (art left, controls right). Content is not hidden under the notch or home indicator (safe areas, both sides in landscape).
- EC: Rotation with a modal or keyboard open (search, rename playlist).
- EC: Rotation lock in Control Center is respected.
- EC: Device family is iPhone only **[Decided]**. Setting `TARGETED_DEVICE_FAMILY` to iPhone means the app is not offered as native on iPad. **[Verify]** Check how it behaves when installed on an iPad (it can still run in compatibility mode), and note it in the App Store listing.
- EC: Safe areas and the notch / Dynamic Island: the mini-player must not hide behind the home indicator.

### S2.2 Tracks list
- EC: Tapping a track while the list is still loading.
- EC: Tapping the same track that is already playing: continue playing, do not restart. **[Decision]**
- EC: List is filtered or sorted and the user taps a track. The queue follows the visible order.
- EC: Row artwork loads late. Show a placeholder first, with no layout jump.
- EC: Currently playing track is highlighted in lists.
- EC: Track with a missing or zero duration.

### S2.3 Albums
- EC: Album with a single track.
- EC: Album with tracks that have no track numbers. Sort by file name.
- EC: Multi-disc album. Show disc headers or sort by disc first.
- EC: No album art on any track. Use a placeholder, or the first track's art if one has it.
- EC: Tracks in the same album with different art. Pick the most common one.
- EC: "Unknown album" group is shown and may hold unrelated tracks. Fine, but label it clearly.

### S2.4 Artists
- EC: Artist names in different case or with extra spaces are merged as one.
- EC: "Various Artists" and featured artists ("A feat. B"). **[Decision]** Keep it simple: use the artist tag as written.
- EC: Artist with one track.
- EC: "Unknown artist" group.

### S2.5 Folders
- EC: An empty folder and a folder with only subfolders.
- EC: A folder with 2,000 files.
- EC: Deleting a folder while viewing it (go back to the parent safely).
- EC: Breadcrumb or back navigation in deep trees.
- EC: Tapping a track in a folder queues the files of that folder only. Does it include subfolders? **[Decision]**

### S2.6 Search
- EC: Case and accent-insensitive search ("cafe" finds "Café").
- EC: Search for text in a non-Latin script.
- EC: Very fast typing. Debounce so the UI does not lag.
- EC: Special characters and an empty string.
- EC: Keyboard covers the mini-player or results.
- EC: A track is played from search results. The queue is the search result list, or the whole library? **[Decision]**

### S2.7 Sort
- EC: Equal values (same artist). Use a stable second sort key (title).
- EC: Missing values sort to the end.
- EC: "Date added" uses the first time the app saw the file, not the file's modified date. **[Decision]** Document it.
- EC: Sort changes while a track is playing. The current queue does not reorder.

### S2.8 Genres
- EC: Numeric genre codes such as "(13)" in old ID3v1 tags. Convert or show as unknown.
- EC: Multiple genres in one tag.

---

## E3 — Core playback

### S3.1 Basic controls
- EC: Previous within the first 3 seconds goes to the previous track. After 3 seconds it restarts the current track (standard player behaviour). **[Decision]**
- EC: Next on the last track: with repeat off, stop and show the first track paused (or stop at the end). Specify one behaviour.
- EC: Seek bar dragged beyond the end, or while buffering.
- EC: Rapid taps on next/previous. Final state must match the last tap, with no skipped-over crashes.
- EC: Play when the queue is empty does nothing sensible and does not crash.
- EC: Tracks with a sample rate or bit depth unusual for iOS (for example 24-bit/192 kHz FLAC). **[Verify]** Play or fail cleanly.
- EC: Corrupt mid-file: plays until the damage, then the error path (S3.8).

### S3.2 Background playback
- EC: iOS terminates the app while music plays in the background. Restore the state on the next launch (S3.7).
- EC: Audio session is taken by another app and given back.
- EC: Playing for 2+ hours with the screen off: no memory growth, battery behaves.
- EC: Low Power Mode does not stop playback.

### S3.3 Lock screen and remote controls
- EC: The lock-screen progress bar matches the app after a speed change. **[Verify]** (A common bug: the bar drifts at 1.5x speed.)
- EC: Seek from the lock screen.
- EC: Remote "next" when at the end of the queue.
- EC: Art and metadata update when the track changes, with no stale info for a second.
- EC: Track with a very long title.
- EC: Headphone double and triple press mapped to next and previous.
- EC: CarPlay and Bluetooth car displays show metadata. CarPlay app support itself is out of scope.

### S3.4 Interruptions
- EC: Call arrives, the user declines. Playback resumes only if iOS says it should. **[Verify]**
- EC: Paused by the user, then an interruption ends. Must not start playing by itself.
- EC: Another music app starts. Sangeet stays paused afterwards.
- EC: Output route changes: headphones unplugged pauses, plugging in does not auto-play.
- EC: Alarm or timer sounds during playback.
- EC: Siri or voice assistant activation lowers or pauses audio and then restores it.

### S3.5 Mini-player
- EC: Hidden when nothing is loaded. Appears after the first play.
- EC: Layout on the smallest supported screen with a long title.
- EC: Swipe gestures do not clash with navigation back gestures. **[Decision]** Keep v1 to tap and buttons only.
- EC: Mini-player progress and state stay in sync with the full player.

### S3.6 Full-screen player
- EC: Dismiss gesture does not conflict with the seek bar.
- EC: Track changes while the player is open: UI updates art, title and bar.
- EC: Seek bar with a very short (under 5 seconds) and a very long (over 2 hours) track. Time format switches to h:mm:ss.
- EC: Missing art, placeholder shown.
- EC: Very long titles and artist names. Do not overlap the controls.
- EC: VoiceOver: the seek bar is adjustable (increment/decrement).
- EC: Large Dynamic Type does not push controls off screen.

### S3.7 Restore session
- EC: The last file no longer exists. Start with an empty player.
- EC: The saved position is past the end of a changed file. Start from 0.
- EC: Restoring the queue: if the queue is saved, handle missing files within it.
- EC: Restore does not auto-play.

### S3.8 Unplayable files
- EC: Several unplayable files in a row. Stop after N failures (for example 5) to avoid an endless skip loop, and tell the user.
- EC: The only track in the queue is unplayable.
- EC: Mark the file as unplayable in the library (a small warning icon) so the user can find and fix it. **[Decision]**
- EC: DRM-protected M4A files (XC-2): message explains why.

---

## E4 — Shuffle, repeat, speed, queue

### S4.1 Shuffle
- EC: Turn shuffle on mid-song: the current song stays first, the rest are shuffled.
- EC: Shuffle off: return to the original order, from the current track onward.
- EC: One-track queue.
- EC: Tracks added to the queue while shuffle is on are placed randomly in the remaining part.
- EC: Repeat all plus shuffle: reshuffle when the cycle ends, and avoid playing the same track twice in a row at the boundary.
- EC: The shuffle state persists across app restarts. **[Decision]**

### S4.2 Repeat
- EC: Repeat one and the user taps next: moves to the next track (repeat one applies to natural track ends only). **[Decision]**
- EC: Repeat all with a single track.
- EC: Repeat state shown with VoiceOver text ("Repeat off", "Repeat all", "Repeat one").

### S4.3 Speed
- EC: Speed applies to the current and following tracks. Persists across restarts. **[Decision]**
- EC: Changing speed while paused.
- EC: Speed at the extreme values with FLAC and large files. CPU use is acceptable.
- EC: A "reset to 1.0x" shortcut.
- EC: Time display, remaining time and lock-screen progress stay correct at non-1.0 speed.
- EC: Out-of-range values saved from an older version are clamped.

### S4.4 Queue
- EC: Reordering the currently playing track.
- EC: Removing the currently playing track: playback moves to the next.
- EC: Queue with 5,000 tracks (a whole library). The view must stay smooth.
- EC: "Play next" with an empty queue.
- EC: Adding the same track many times is allowed.
- EC: Queue is cleared when a new list is started by tapping a track. **[Decision]** Ask or replace; replace is simplest.

### S4.5 Sleep timer
- EC: Timer ends while the app is in the background or the screen is locked. It must still stop playback. **[Verify]**
- EC: Timer set, then the user pauses and resumes.
- EC: "End of current track" option.
- EC: Cancel the timer. A visible indicator shows time left.
- EC: Fade out in the last seconds (nice to have).

### S4.6 Gapless
- EC: MP3 encoder delay produces gaps unless the files carry gapless info. **[Verify]** State clearly what is achievable.
- EC: Different sample rates between consecutive tracks.
- EC: Combined with speed change and shuffle.

---

## E5 — Playlists

### S5.1 Create, rename, delete
- EC: Duplicate playlist names. Allow, or block? **[Decision]** Recommend allow with the same name, as Apple Music does.
- EC: Name with only spaces, emojis, 200 characters. Trim, limit to a sensible length and show a message.
- EC: Delete the playlist that is currently playing. Playback continues from the queue.
- EC: Rename to the same name.
- EC: 500 playlists render smoothly.
- EC: Playlist created from a track menu ("New playlist…") adds that track.
- EC: Created while offline (always). Not an issue, only for completeness.

### S5.2 Add and remove
- EC: Add many tracks at once (select multiple, or add an album).
- EC: Adding to a playlist that has a very large number of tracks (5,000).
- EC: A track added twice **[Decided: not allowed]**. The same track exists once per playlist. Adding it again shows "Already in this playlist" and changes nothing.
- EC: Bulk add where some tracks are already present: add only the new ones and report "Added 8, 2 already in playlist".
- EC: Two different files with identical tags are different tracks and can both be in one playlist. Identity is by file path, not tags.
- EC: A track becomes "Unavailable" and then the same file is re-copied: it must not create a second entry.
- EC: Remove a track from a playlist does not delete the file. The wording makes this clear.
- EC: "Delete from library" is not a v1 feature, so the user knows files are deleted only through the Files app. **[Decision]**

### S5.3 Reorder
- EC: Reorder while a track from that playlist is playing. The queue is not changed unless the user restarts the playlist. **[Decision]**
- EC: Drag to the first and last position, and drag with a long list (auto-scroll).
- EC: Reorder is saved even if the app is killed right after.

### S5.4 Play and shuffle
- EC: Empty playlist. Play and Shuffle are disabled.
- EC: A playlist where all files are missing.
- EC: Playlist with unplayable files.

### S5.5 Persistence and missing files
- EC: A file is gone: the entry stays in the playlist, greyed out and labelled "Unavailable". **[Decided]** The user can remove it, or restore the file and recover the entry.
- EC: Unavailable entries are skipped in playback (play, shuffle, next, previous), and never counted as the end of the playlist. A playlist with only unavailable entries cannot be played (Play and Shuffle disabled).
- EC: Tapping an unavailable entry explains why ("File not found. It may have been deleted or renamed.") and offers "Remove".
- EC: Track counts and total duration on the playlist screen exclude unavailable entries, or label them. Pick one and be consistent.
- EC: VoiceOver reads "Unavailable" for these rows.
- EC: Unavailable entries are not shown in the "Add to playlist" picker (they are not in the library).
- EC: The user renames a file: the playlist entry becomes unavailable (see S1.2).
- EC: Update from version N to N+1 keeps all playlists.
- EC: Database corruption (S0.5).
- EC: Playlist ordering in the list: by name, by created date, or manual. **[Decision]**

---

## E6 — Favourites and recents

### S6.1 Favourite
- EC: Favouriting a track from a view that is not the player updates all open screens.
- EC: Favouriting an unavailable track is not possible.
- EC: Quick double-tap on the heart does not toggle twice by mistake.
- EC: VoiceOver says "Favourite, on" or "off".

### S6.2 Favourites list
- EC: Zero favourites: empty message "Tap the heart on any song".
- EC: Order: newest favourited first. **[Decision]**
- EC: Unavailable favourites (file deleted): same rule as playlists.

### S6.3 Recents
- EC: A track played for under the threshold does not count.
- EC: The same track played twice moves to the top, no duplicate.
- EC: Seeking and replaying the same track.
- EC: Repeat one: counts once per session, or each loop? **[Decision]** Recommend once.
- EC: Limit reached: drop the oldest.
- EC: "Clear history" asks for confirmation.
- EC: Recents survive restarts and updates.

---

## E3 additions

### S3.7 Restore session (now Must, edge cases added)
- EC: App killed in the middle of a track: restore to within a few seconds of the saved position.
- EC: The saved queue has tracks that are now missing or unavailable. Drop them and keep the rest.
- EC: The saved track itself is missing. Show an empty player, no error loop.
- EC: Restored while the phone has no audio output or is in Silent mode. No crash.
- EC: Restore must not trigger a rescan delay. Show the mini-player at once and update when the scan ends.
- EC: A user opens the app via "Open in…" with a new file while a restored session exists. The new request wins.
- EC: Corrupt saved state (after a crash). Ignore it and start clean.
- EC: Speed settings are restored with the session. (Equalizer settings are v2.)

### S3.9 Next and previous: tap and 30-second long-press (decided)
- EC: A long press must not also trigger the tap action (no track change after a jump). Test on slow and fast touches.
- EC: Long press on a track shorter than 30 seconds: Next goes to the next track, Previous goes to 0:00.
- EC: Long press with less than 30 seconds left: go to the next track.
- EC: Long press while paused: the position moves, the state stays paused.
- EC: Repeated long presses in a row: each is one jump of 30 seconds, and the final position is right.
- EC: Long press while the track changes. It applies to the new track, or is ignored, never to a track that has gone.
- EC: Touch cancelled by a system gesture (Control Center swipe, call). Do nothing, no half jump.
- EC: Speed other than 1.0x: 30 seconds means 30 seconds of the song, not of clock time.
- EC: Previous single tap rule (3-second rule) still applies: after 3 seconds into a track, a tap restarts it. **[Decision]** Confirm.
- EC: At the last track with repeat off, a tap on Next follows the end-of-queue rule. A long press jumps and stops at the end of the track.
- EC: VoiceOver users cannot long press easily, so provide the custom actions.
- EC: The lock screen cannot show our long press. Check which commands iOS shows, and make sure that nothing that is unavailable is promised in the app's help text.

## E9 — Equalizer (v2, not in the v1 build)
These edge cases are kept for later. Skip them in v1 test plans.

### S9.1 Engine
- EC: Maximum bass boost on a loud track: no clipping or crackle (headroom is applied).
- EC: Toggle on and off while playing, while paused, while the track changes.
- EC: Combined with 0.5x and 2.0x speed on FLAC. CPU and battery stay acceptable.
- EC: Headphones, Bluetooth, speaker and AirPlay: the setting applies on all outputs. Changing output does not reset the equalizer.
- EC: App returns from background or after an audio interruption: the equalizer is still active. **[Verify]** (A common bug is the effect silently dropping out after a call.)
- EC: Gapless playback (if built) with the equalizer on.
- EC: Mono files, and files with unusual sample rates.
- EC: Equalizer on a very long file (2 hours) does not leak memory.

### S9.2 Screen
- EC: Dragging sliders gives smooth live audio changes without zipper noise or crackling.
- EC: Two sliders touched together.
- EC: Landscape layout fits all sliders on the smallest screen.
- EC: Dark and light mode, large text.
- EC: The screen opened while nothing is playing: changes are saved and apply on the next play.

### S9.3 Presets
- EC: Moving a slider after choosing a preset switches the label to "Custom". Returning exactly to a preset's values may show that preset again.
- EC: Preset names are localised later. Do not store the name as the identifier. Store the band values or a stable ID.
- EC: "Bass boost" preset on small phone speakers has little effect. This is expected, not a bug. State it in help text.

### S9.4 Reset
- EC: Reset while playing does not cause a pop.
- EC: Reset needs no confirmation (it is easy to undo by choosing a preset again). **[Decision]**

### S9.5 Persistence
- EC: Update from a version without the equalizer. Default is Normal and off.
- EC: Stored values outside the allowed range (a future change of range) are clamped.

### S9.6 Custom presets
- EC: Duplicate names, empty name, very long name, deleting the active preset (falls back to Custom, not flat).

## S6.3 update (recent plays, decided)
- EC: Recently played is last-in-first-out (D5). A track counts only after 5 seconds of playback (D10). Skipping before that adds nothing.
- EC: Playback time counts real listening only: time while paused does not count. A seek past 5 seconds does not count by itself. **[Decision]** Recommend counting elapsed playing time, not the position.
- EC: A track shorter than 5 seconds counts once it finishes.
- EC: Playing speed 2.0x: 5 seconds of playing time, not of song time. Keep it simple.
- EC: If the app is killed before the 5 seconds, nothing is added.
- EC: Repeat one: a loop does not add new entries, it only moves the track to the top once.
- EC: A track that becomes unavailable is removed from recents.
- EC: Playing a playlist of 200 tracks fully pushes everything else past the cap of 100. This is expected.

## E7 — Quality and release readiness

### S7.1 Accessibility
- EC: VoiceOver reading order of the player is logical. Buttons have labels in the device language.
- EC: Reduce Motion, Bold Text, Increase Contrast and Smart Invert do not break the layout.
- EC: Colour is never the only indicator (for example the favourite or playing state).

### S7.2 Offline and privacy check
- EC: Verify with a network monitor that the app makes zero requests.
- EC: Third-party libraries do not add hidden networking, crash reporting or analytics. Review all dependencies, including transitive ones.
- EC: React Native development tools (Metro) connect to a network only in debug builds. Release builds must not.
- EC: Check that the Info.plist has no permissions the app does not use.

### S7.3 Performance
- EC: Cold start time on iPhone 12 with 5,000 tracks.
- EC: Memory use over a 3-hour session.
- EC: Battery use during 1 hour of background playback.
- EC: List scrolling at 60 fps with artwork.

### S7.4 Device testing
- EC: Test on different iOS versions within the supported range, and on a small and a large screen.
- EC: Test with a fresh install, an update from the previous build (data kept), and a reinstall.
- EC: Test with a real library: mixed tag quality, non-English names, large files.

### S7.5 Icon and branding
- EC: Icon works in light, dark and tinted modes (newer iOS).
- EC: Launch screen has no text that needs translation.

### S7.6 New story proposed: Data-loss warning and backup note (S)
As a listener, I want to know that deleting Sangeet deletes my music files, so I do not lose them by accident.
- AC: The empty state or a Settings/About screen states that files in the app folder are removed if the app is deleted, and suggests keeping the originals elsewhere.
- EC: Mention that device backups (iCloud or Finder) may include the app folder and the music. **[Verify]**

### S7.7 New story proposed: Basic Settings and About screen (S)
- AC: App version, supported formats, privacy statement ("no data collected"), and an optional rescan library button, which helps when a scan seems stuck.
- EC: Rescan while playing does not stop playback.
- EC: Include "Reset app data" only if confirmed. **[Decision]**

---

## E8 — Release preparation (later)
- EC: App Review testers have no music files. Provide sample royalty-free tracks in the review notes, or a way to import them, otherwise Apple sees an empty app and may reject it as having "minimal functionality". This is a known risk for apps like this. **[Verify]**
- EC: Do not include copyrighted sample music in the app.
- EC: The privacy policy URL may be required by the store even for an app that collects nothing. **[Verify]**
- EC: Screenshots without copyrighted album art.

---

## Decisions already made
- D1 Missing playlist files show as "Unavailable" (see S5.5).
- D2 Renamed files lose their playlist and favourite links (see S1.2).
- D3 No duplicate track within one playlist (see S5.2).
- D4 Portrait and landscape on iPhone; iPad not targeted (see S2.1).

## New decisions still open
3. Duplicate playlist names (the same track rule is decided; this is about playlist names).
4. "Previous" button rule (3-second rule) and "next at end of queue" behaviour.
5. Behaviour of repeat one when the user taps next.
6. Whether shuffle, repeat and speed persist across restarts.
7. Search result queue: results only, or whole library.
8. Folder play: include subfolders or not.
9. How artist and album grouping handles "album artist" and case differences.
10. Import name clash: keep both or replace.
11. Sorting rules for "The", accents and missing values.
12. Whether to keep an automatic database backup.

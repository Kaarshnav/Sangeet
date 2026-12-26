- source_plan: `_bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md`
  summary: Release plist still ships `NSAllowsLocalNetworking` true; make it Debug-only.
  evidence: ios/Sangeet/Info.plist is shared by Debug and Release; INV-1 offline stance does not need it. Needs Xcode config split (S7.2).
- source_plan: `_bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md`
  summary: Unverified: COLLATE NOCASE folds ASCII only, so non-ASCII case variants of a path may create two track rows.
  evidence: Comment in 0001_init.ts admits it. Settle by checking iOS file-system case behaviour on device, then use a normalised lowercase key column if needed.
- source_plan: `_bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md`
  summary: Record TagLib licence choice (MPL vs LGPL), add NOTICE, pin source by commit or checksum, and decide on zlib.
  evidence: ios/TagLib/TagLib.podspec lists both licences, fetches a mutable tag at pod install, builds without zlib so compressed ID3v2 frames are dropped.
- source_plan: `_bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md`
  summary: Improve spike measurement: timer-based peak memory, cold vs warm art cache, 1,000-file set generator, S0.2/S0.5 result doc, set pitchAlgorithm, async AVURLAsset duration load.
  evidence: ScanSpike samples memory only between batches of 25; docs/ has reports for S0.3 and S0.4 only; deprecated sync duration API per file.
- source_plan: `_bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md`
  summary: TagLib on malformed files can crash with a signal that catch(...) cannot stop; harden or isolate before epic 2 scans user libraries.
  evidence: TagLibWrapper.mm only catches C++ exceptions; INV-5 requires no crash. Unverified until fuzzed on device.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-foundation-spikes/tickets/story-developer-hardens-the-tag-reader-before-real-libraries-are-scanned-plan.md`
  summary: Migration 0002 deletes the later of two rows that fold to the same track key.
  evidence: Cascade removes its favourites and recents, and playlist items keep a path with no row. Unverified; only matters if a database with case-variant rows exists, so confirm none ships before epic 2 release.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-foundation-spikes/tickets/story-developer-hardens-the-tag-reader-before-real-libraries-are-scanned-plan.md`
  summary: `foldTrackKey` uses toLowerCase, so final sigma and ß/SS are not folded like APFS.
  evidence: Review reading of `src/domain/paths.ts`; rare in real file names.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/tickets/story-listener-copies-songs-in-and-sees-them-appear-plan.md`
  summary: Songs under a folder reached through a symlink get track ids that depend on directory listing order.
  evidence: Review of walk() inode dedupe; a changed order reads as removed plus added and drops favourites and recents. Unverified on a device.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/tickets/story-listener-copies-songs-in-and-sees-them-appear-plan.md`
  summary: Stale in-flight crash marks after a database error can quarantine files until the app restarts.
  evidence: Review of readAll mark/clear order; settle by forcing a markInFlight failure in a test.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/tickets/story-listener-copies-songs-in-and-sees-them-appear-plan.md`
  summary: Every scan chunk reloads the whole song list.
  evidence: About 250 full reloads at 1,000 files; measure in the device 1,000-file run before optimising.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/tickets/story-listener-receives-songs-by-open-in-and-airdrop-plan.md`
  summary: Files that failed to copy, or were not reached after storage-full, stay in Documents/Inbox and are never retried or shown.
  evidence: Import release rule keeps unprocessed files; the scan skips Inbox. Needs a retry or clean-up rule once the device behaviour is known.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-library-scan-first-run/tickets/story-listener-receives-songs-by-open-in-and-airdrop-plan.md`
  summary: Import error wording (storage full, couldn't read) is not in EXPERIENCE.md and says "iPhone".
  evidence: Review against the pickers-and-import contract; ask UX for the copy.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-songs-in-the-app-shell-plan.md`
  summary: Saved theme is read after the database opens, so a forced Dark or Light can flash the System theme at launch.
  evidence: ThemeProvider gets settings only once services exist. Unverified on a device; fix by reading the saved value before first paint.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-songs-in-the-app-shell-plan.md`
  summary: FlashList inside a hidden tab pane may lose its scroll offset.
  evidence: Shell keeps panes mounted with display none; only mounted state is tested. Settle on the device scroll check (E03-REQ-07, 12).
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-songs-in-the-app-shell-plan.md`
  summary: Dock card does not grow at large Dynamic Type, landscape dock only trims padding, pulse bars ignore Reduce Motion.
  evidence: Review against EXPERIENCE.md accessibility and landscape sections.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-albums-and-artists-plan.md`
  summary: Albums with featured-artist tracks ("A feat. B") become "Various artists", and untagged same-name albums by different artists merge.
  evidence: Both follow E03-REQ-26 and REQ-28 literally; likely common in real libraries. Ask product for a softer rule before release.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-albums-and-artists-plan.md`
  summary: Album and artist index builds on every song change, not on first visit of Albums or Artists.
  evidence: AppShell useMemo(buildLibraryIndex(songs)); re-measure on the 5,000-song check in release readiness.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-folders-and-searches-plan.md`
  summary: Search ranking is substring and name-only, so a search for an artist lists all their songs and albums among the results.
  evidence: Review of search.ts ranking. Ask product whether artists and albums rank above songs.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-browses-folders-and-searches-plan.md`
  summary: Search results are not announced to VoiceOver, and the Folders Back row differs from the top-bar Back used on other pages.
  evidence: Review of SearchScreen and FoldersScreen; confirm on the device accessibility pass.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-starts-from-home-plan.md`
  summary: Home cover tint is a hash of the cover path, not the cover's real colour.
  evidence: JS cannot read cover pixels without a native module. Epic 4's adaptive backdrop should replace coverTint.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/tickets/story-listener-starts-from-home-plan.md`
  summary: Greeting reads "Good evening" from 00:00 to 04:59.
  evidence: EXPERIENCE.md#home gives only the afternoon range; ask UX whether the small hours need their own greeting.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-plays-songs-in-the-background-and-from-the-lock-screen-plan.md`
  summary: Decision needed: AD-12 (Previous always goes back and wraps; Next on last wraps) conflicts with the story's 3 s Previous rule and stay-paused-on-last.
  evidence: Code follows the story (E04-REQ-11, 12, 13, 15). Product owner to choose; amend AD-12 or the story.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-plays-songs-in-the-background-and-from-the-lock-screen-plan.md`
  summary: Unplug pause relies on AVPlayer; the adapter never emits route-lost (E04-REQ-09).
  evidence: Library exposes no route-change event. Add an AVAudioSession route observer in the adapter if the device run shows no pause.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-plays-songs-in-the-background-and-from-the-lock-screen-plan.md`
  summary: Full queue is loaded into the engine on every context change; commands run serially.
  evidence: Gap on context change and a 5,000-song queue cost; one slow load delays lock-screen commands. Measure on the device.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-controls-playback-from-now-playing-and-the-dock-card-plan.md`
  summary: Setting the rate with nothing playing may start playback on some RNTP/SwiftAudioEx versions (INV-3), and restoreSpeed runs at start-up.
  evidence: Review of applyRate/restoreSpeed; device check: launch paused with a saved 1.25x.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-controls-playback-from-now-playing-and-the-dock-card-plan.md`
  summary: A reshuffle cancelled by a newer navigation leaves the engine's native auto-advance on a stale order; echoes after reorder are ignored only by a 500 ms window.
  evidence: Implementer's remaining-risk note; settle on a device with rapid shuffle toggles.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-controls-playback-from-now-playing-and-the-dock-card-plan.md`
  summary: Now Playing light covers need a stronger scrim for 4.5:1 text; wash colour is a path hash, not the cover's colour.
  evidence: One fixed 0.45 black scrim gives roughly 3.4:1 on a white cover. Needs a native colour read.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-manages-the-queue-and-resumes-where-they-left-off-plan.md`
  summary: Engine reorder is remove-all-then-re-add (O(n)); with 5,000 songs it outlasts the 500 ms echo-suppression window, so a song ending right after an edit can be swallowed.
  evidence: Review of RntpPlayerEngine.reorder and REORDER_ECHO_MS. Measure on the device 5,000-song queue; consider move/remove commands per AD-3.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-play-music/tickets/story-listener-manages-the-queue-and-resumes-where-they-left-off-plan.md`
  summary: Queue "Next from" label always reads "your library"; drag-to-reorder has no auto-scroll; row menu is an Alert.
  evidence: Lists carry no name until playlists exist; contract asks for an anchored menu. Revisit after epic 5 and the device drag check.

- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-playlists/tickets/story-listener-builds-and-plays-playlists-plan.md`
  summary: Playlist drag has no auto-scroll, the dragged row may draw under later rows inside FlashList cells, and Move up/down exists only as a VoiceOver action.
  evidence: Review of PlaylistDetail drag; sighted users with a 5,000-song playlist can reorder only within the visible window. Check on a device.
- source_plan: `_bmad-output/initiative-sangeet-v1/tickets/epic-playlists/tickets/story-listener-builds-and-plays-playlists-plan.md`
  summary: Playlist copy not in the contract: bulk add when all songs are held, "Added N to name", "Couldn't save. Try again.", "This playlist no longer exists".
  evidence: Implementer-chosen wording; ask UX for copy.

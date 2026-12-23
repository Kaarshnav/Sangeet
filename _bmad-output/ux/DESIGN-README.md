# Sangeet: What the UI Looks Like

Sangeet is an offline-first music player for iPhone. These are static renders of the interactive mockups, so a developer, reviewer or agent can see the intended UI at a glance. For behavior, copy and edge cases open each screen's `EXPERIENCE.md`; for everything else start with [HANDOFF.md](HANDOFF.md). The interactive HTML mockups are linked under each section.

## Look and feel
Clean, light and calm, like Apple Music, with the layout ideas of Samsung Music (a large rounded cover, frosted controls, a persistent now-playing card). Warm cream pages, one saffron accent, and the album cover supplies the color on the player screen. Light, Dark and System themes. Tokens and rules: [branding/DESIGN.md](../branding/DESIGN.md).

<table><tr><td align="center" valign="top"><img src="screenshots/app-icon.png" width="300"><br><sub>App icon (mono, same in every theme)</sub></td><td align="center" valign="top"><img src="screenshots/brand-book.png" width="300"><br><sub>Brand book (open the HTML for the interactive version)</sub></td></tr></table>

Brand: [BRAND.md](../branding/BRAND.md) · Logos: [branding/logos/](../branding/logos/) · Interactive: [brand-identity-sangeet.html](../branding/brand-identity-sangeet.html)

## 1. First run: the empty state
Shown when there is no music yet. It explains how to add songs: AirDrop, or a Mac with a cable, then copy into the Sangeet folder in Files. No tab bar here.
<table><tr><td align="center" valign="top"><img src="screenshots/empty-state.png" width="230"><br><sub>Light</sub></td><td align="center" valign="top"><img src="screenshots/empty-state-dark.png" width="230"><br><sub>Dark</sub></td></tr></table>

Spec: [empty-state/EXPERIENCE.md](empty-state/EXPERIENCE.md) · Mockup: [empty-state.html](empty-state/mockups/empty-state.html)

## 2. Home, library and the floating dock
Home opens on "Continue listening" and recent albums. The floating dock holds the now-playing card above the four tabs (Home, Library, Playlists, Search); the active tab is a filled saffron pill. The top bar has the equalizer icon (hidden in v1), the Settings gear and a ⋯ menu.
<table><tr><td align="center" valign="top"><img src="screenshots/home.png" width="230"><br><sub>Home</sub></td><td align="center" valign="top"><img src="screenshots/home-dark.png" width="230"><br><sub>Home, dark</sub></td><td align="center" valign="top"><img src="screenshots/home-nothing-playing.png" width="230"><br><sub>Nothing playing yet</sub></td></tr></table>
<table><tr><td align="center" valign="top"><img src="screenshots/library-songs.png" width="175"><br><sub>Library: Songs</sub></td><td align="center" valign="top"><img src="screenshots/library-albums.png" width="175"><br><sub>Library: Albums</sub></td><td align="center" valign="top"><img src="screenshots/playlists.png" width="175"><br><sub>Playlists</sub></td><td align="center" valign="top"><img src="screenshots/search.png" width="175"><br><sub>Search</sub></td></tr></table>

Spec: [library/EXPERIENCE.md](library/EXPERIENCE.md) · Mockup: [library.html](library/mockups/library.html) (variants explored in [library-variants.html](library/mockups/library-variants.html))

## 3. Now Playing
The full-screen player opens from the dock card or the Continue card. The backdrop is a blurred copy of the album cover; controls sit on a frosted glass panel. Previous and next jump 30 seconds on long press. Shuffle and repeat turn red when on. Landscape is supported.
<table><tr><td align="center" valign="top"><img src="screenshots/now-playing-playing.png" width="230"><br><sub>Playing</sub></td><td align="center" valign="top"><img src="screenshots/now-playing-no-artwork.png" width="230"><br><sub>No artwork</sub></td><td align="center" valign="top"><img src="screenshots/player-from-library.png" width="230"><br><sub>Opened from the library</sub></td></tr></table>
<table><tr><td align="center" valign="top"><img src="screenshots/now-playing-landscape.png" width="520"><br><sub>Landscape</sub></td></tr></table>

Spec: [now-playing/EXPERIENCE.md](now-playing/EXPERIENCE.md) · Mockup: [now-playing.html](now-playing/mockups/now-playing.html)

## 4. Queue
Opened from the ☰ button on Now Playing: what is playing, songs you added ("Playing next"), and the rest of the list. Drag to reorder, ⋯ to remove or play next.
<table><tr><td align="center" valign="top"><img src="screenshots/queue.png" width="230"><br><sub>Queue</sub></td></tr></table>

Spec: [queue/EXPERIENCE.md](queue/EXPERIENCE.md) · Mockup: [queue.html](queue/mockups/queue.html)

## 5. Playlists
Playlist detail shows a collage cover, counts (unavailable songs excluded), Play, Shuffle and Add songs. Missing files stay in the list, greyed out as "Unavailable". Edit mode lets you reorder and remove.
<table><tr><td align="center" valign="top"><img src="screenshots/playlist-detail.png" width="230"><br><sub>Playlist detail</sub></td><td align="center" valign="top"><img src="screenshots/playlist-detail-edit.png" width="230"><br><sub>Edit mode</sub></td></tr></table>

Spec: [playlist-detail/EXPERIENCE.md](playlist-detail/EXPERIENCE.md) · Mockup: [playlist-detail.html](playlist-detail/mockups/playlist-detail.html)

## 6. Album and artist
<table><tr><td align="center" valign="top"><img src="screenshots/album-detail.png" width="230"><br><sub>Album</sub></td><td align="center" valign="top"><img src="screenshots/artist-detail.png" width="230"><br><sub>Artist</sub></td></tr></table>

Spec: [album-artist-detail/EXPERIENCE.md](album-artist-detail/EXPERIENCE.md) · Mockup: [album-artist-detail.html](album-artist-detail/mockups/album-artist-detail.html)

## 7. Favourites, Recently played, Settings
Favourites and Recently played reuse the playlist layout. Settings holds the theme (Light, Dark, System), rescan, supported formats, privacy and help.
<table><tr><td align="center" valign="top"><img src="screenshots/favourites.png" width="230"><br><sub>Favourites</sub></td><td align="center" valign="top"><img src="screenshots/recently-played.png" width="230"><br><sub>Recently played</sub></td><td align="center" valign="top"><img src="screenshots/settings.png" width="230"><br><sub>Settings</sub></td></tr></table>

Spec: [favourites-recents-settings/EXPERIENCE.md](favourites-recents-settings/EXPERIENCE.md) · Mockup: [favourites-recents-settings.html](favourites-recents-settings/mockups/favourites-recents-settings.html)

## 8. Sheets: add to playlist, add songs, import
Bottom sheets for adding a song to a playlist (or creating one), picking many songs for a playlist, and receiving files from AirDrop or "Open in" (with Keep both, Replace and Skip for duplicate names).
<table><tr><td align="center" valign="top"><img src="screenshots/add-to-playlist.png" width="230"><br><sub>Add to playlist</sub></td><td align="center" valign="top"><img src="screenshots/add-songs-picker.png" width="230"><br><sub>Add songs picker</sub></td><td align="center" valign="top"><img src="screenshots/import-duplicate.png" width="230"><br><sub>Import: duplicate file</sub></td></tr></table>

Spec: [pickers-and-import/EXPERIENCE.md](pickers-and-import/EXPERIENCE.md) · Mockup: [pickers-and-import.html](pickers-and-import/mockups/pickers-and-import.html)

## Notes
- Screens are rendered from the HTML mockups in a headless browser. They are design references, not final pixels: real iOS uses SF Pro, SF Symbols and native blur.
- Landscape is shown only for Now Playing; other screens use the same content with wider rows (see [HANDOFF.md](HANDOFF.md)).
- Placeholder song names, artists and gradient covers stand in for real album art.
- Not yet designed: launch screen, grouped search results.

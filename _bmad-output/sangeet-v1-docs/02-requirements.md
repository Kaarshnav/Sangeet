# Sangeet — Requirements (v1)

Status: Draft v1. Priority: **M** = must have, **S** = should have, **C** = could have. Anything tagged **[Assumption]** was not stated by the product owner and needs confirmation.

## 1. Functional requirements

### 1.1 Getting music in
| ID | Requirement | Pri |
|---|---|---|
| FR-01 | The app exposes its `Documents` folder in the Files app (*On My iPhone → Sangeet*). | M |
| FR-02 | The app scans `Documents` and its subfolders for MP3, M4A and FLAC files on launch and each time it returns to the foreground. | M |
| FR-03 | When a file is removed or renamed outside the app, the library updates. Favourites and recents drop entries that no longer exist. Playlists keep them shown as "Unavailable" (FR-45). A renamed or moved file counts as a new track and loses its playlist and favourite links. | M |
| FR-04 | When the library is empty, the app shows a screen explaining how to add music (Files app, AirDrop, Finder). | M |
| FR-05 | The app can open audio files sent via "Open in…" or AirDrop and copy them into the library. | S |

### 1.2 Library
| ID | Requirement | Pri |
|---|---|---|
| FR-10 | Browse by Tracks, Albums, Artists and Folders. | M |
| FR-11 | Read title, artist, album, track number and embedded album art from the file tags. If a tag is missing, show the file name as the title and "Unknown artist/album". | M |
| FR-12 | Search tracks, albums and artists by text. | S |
| FR-13 | Sort tracks (title, artist, date added). | S |
| FR-14 | Genres tab. | C |

### 1.3 Playback
| ID | Requirement | Pri |
|---|---|---|
| FR-20 | Play, pause, next, previous, seek. | M |
| FR-21 | Shuffle on/off. | M |
| FR-22 | Repeat off / repeat all / repeat one. | M |
| FR-23 | Playback speed adjustment from 0.5x to 2.0x without changing pitch. **[Confirmed]** | M |
| FR-24 | Audio keeps playing when the screen is locked or the user switches apps. | M |
| FR-25 | Lock-screen and Control Center show title, artist, album art and working controls. Headphone buttons work. | M |
| FR-26 | Playback pauses on interruptions (phone call, other app) and resumes sensibly. Pauses when headphones are unplugged. | M |
| FR-27 | A mini-player is shown on library screens. Tapping it opens the full-screen player. | M |
| FR-28 | A play queue the user can view and reorder. | S |
| FR-29 | Sleep timer. | C |
| FR-30 | Gapless playback. | C |
| FR-31 | Transport controls: one Previous and one Next button, with the skip-track icons seen in Samsung/Spotify players. **[Decided]** A single tap on Next goes to the next track. A single tap on Previous goes to the previous track (or restarts the current one, see 05). A long press on Next jumps forward 30 seconds in the current track. A long press on Previous jumps back 30 seconds. Each long press is one jump, not continuous fast-forward. | M |
| FR-32 | Session restore: after the app is closed or killed and reopened, it shows the last track, position, queue, shuffle, repeat and speed, paused. It does not start playing by itself. | M |

### 1.4 Playlists, favourites, recents
| ID | Requirement | Pri |
|---|---|---|
| FR-40 | Create, rename and delete playlists. No limit on the number. Expect about 50 per user. | M |
| FR-41 | Add and remove tracks, and reorder tracks within a playlist. | M |
| FR-42 | Mark a track as a favourite and show a Favourites list. | M |
| FR-43 | Keep a Recently Played list in last-in-first-out order: the most recently played track is at the top. A track played again moves to the top, with no duplicate. The cap is 100 tracks. | M |
| FR-44 | All of the above persists across restarts and app updates. | M |
| FR-45 | A playlist entry whose file is missing stays in the playlist, shown greyed out as "Unavailable". It is skipped in playback and can be removed by the user. It becomes playable again if the file returns at the same path. | M |
| FR-46 | A track can appear only once in a given playlist, but in any number of playlists. Adding a duplicate is blocked with a message. | M |

### 1.5 UI
| ID | Requirement | Pri |
|---|---|---|
| FR-50 | Layout inspired by Samsung Music: bottom or top tabs for the library, a persistent mini-player, a full-screen player. | M |
| FR-51 | No Samsung names, logos, icons, fonts or other assets. The app name is Sangeet. | M |
| FR-52 | Dark and light mode following the system setting. **[Assumption]** | S |

### 1.6 Equalizer — **v2, NOT in v1**
Do not build these in v1. They are kept here so the v1 design does not block them. Priorities below apply to v2.

| ID | Requirement | Pri |
|---|---|---|
| FR-60 | An equalizer screen reachable from the player and from Settings. Equalizer on/off switch. | M |
| FR-61 | Multi-band sliders (5 bands recommended **[Assumption]**) with gain limits, so the user can build a custom setting. | M |
| FR-62 | Presets, at least: Normal (flat), Bass boost, Treble boost, Vocal, Pop, Rock, Jazz, Classical, Dance. A "Bass mode" (strong low-frequency boost) is included. The final list is **[Assumption]**. | M |
| FR-63 | A Reset button returns the sliders to flat. | M |
| FR-64 | The chosen setting persists across tracks, restarts and app updates and applies to all tracks. | M |
| FR-65 | The equalizer works together with background playback, lock screen, speed change and every format (MP3, M4A, FLAC). No clipping or distortion at maximum boost (use a limiter or automatic headroom). | M |
| FR-66 | Users can save their own custom presets. | C |
| FR-67 | Volume-level extras (loudness, virtual surround). | C |

## 2. Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-01 | Works fully with no network. The app does not request network access, contains no ad or analytics SDKs, and collects no data. |
| NFR-02 | Platform: iOS, minimum device iPhone 12. Minimum iOS version is set to the lowest version the chosen React Native release supports and must be confirmed to cover iPhone 12. |
| NFR-03 | Stack: bare React Native CLI, TypeScript (strict mode). No Expo. |
| NFR-04 | Library scan of 1,000 tracks should not block the UI. Show cached results at once and update in the background. Exact targets are **[Assumption]**. |
| NFR-05 | Playlists store file paths relative to `Documents`, not absolute paths, because the container path can change. |
| NFR-06 | Local data is stored in an on-device database (SQLite recommended, to be confirmed in architecture). |
| NFR-07 | The app handles damaged or unplayable files without crashing. It skips the file and shows a clear message. |
| NFR-08 | Accessibility basics: VoiceOver labels on controls and support for Dynamic Type. **[Assumption]** |
| NFR-09 | Orientation: portrait and landscape on iPhone. Rotation never interrupts playback. |
| NFR-10 | Device family: iPhone only. iPad is not targeted. |

## 3. Rules and constraints
- Android is out of scope for v1. Do not write Android-specific code.
- Files are never uploaded or shared anywhere by the app.
- The app only reads audio files from its own `Documents` folder in v1.

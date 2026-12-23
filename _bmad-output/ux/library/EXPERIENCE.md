---
name: Sangeet Library, Home and Dock
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/02-requirements.md, ../../sangeet-v1-docs/04-epics-and-stories.md]
---

# Library, Home and Dock: EXPERIENCE

Chosen layout: **Warm home + floating dock** (option C). Stories S2.x, S3.5, FR-10 to FR-13, FR-27, FR-42, FR-43, FR-50. Inherits [DESIGN.md](../../branding/DESIGN.md); this file wins over [mockups/library.html](mockups/library.html). Other options explored in [mockups/library-variants.html](mockups/library-variants.html). Empty library uses [empty-state](../empty-state/EXPERIENCE.md).

## Navigation
<a id="nav"></a>
Floating dock with four tabs: **Home, Library, Playlists, Search**. Library holds a segmented control: **Songs, Albums, Artists, Folders**. Playlists holds Favourites, Recently played (newest first, max 100), user playlists, "New playlist". Genres is a Could (FR-14), not shown.

## Top bar
<a id="topbar"></a>
| Screen | Left | Center | Right |
|---|---|---|---|
| Home | Sangeet mark and name | none | equalizer icon (hidden in v1), settings gear, ⋯ menu |
| Library, Playlists, Search | Home button (back to Home) | screen title | equalizer icon (hidden in v1), settings gear, ⋯ menu |

The ⋯ menu holds: Playlists: New playlist; every screen: Rescan library, Open Sangeet folder in Files. The equalizer icon is a **v2** feature (FR-60 to FR-66). Design the slot now; ship it hidden in v1, show it in v2.

## Home
<a id="home"></a>
Greeting "Good evening" and "Pick up the music"; **Continue listening** card (cover, title, artist, position; tap opens Now Playing); **Recently played** carousel; **Your library** chips (Songs, Albums, Artists, Folders, Favourites). Background gets a faint tint from the current cover. With no song loaded the card becomes "Nothing playing yet / Pick a song to get started." The Continue card and the dock mini-player may both show the current song on Home. Accepted by user.

## Floating dock
<a id="dock"></a>
One floating container, a slightly darker shade of the current screen color (dark mode: slightly lighter). Top: **now-playing card** (cover, title, artist, play/pause, next, thin progress line; tap opens Now Playing; long-press Next +30 s). A visible gap separates it from the tab row below. Hidden card when no song is loaded; dock then holds tabs only. Not shown on the empty-state screen.

## Library screens
<a id="library"></a>
| Segment | Content |
|---|---|
| Songs | "Play all" and "Shuffle" buttons with song count; rows of 48px cover, title, artist, duration (sorting is a v2 feature; Songs are ordered by title) |
| Albums | 2-column cover grid |
| Artists | initial-letter avatar, name, song count |
| Folders | folders with song counts |

The playing row shows pulse bars and a saffron title; bars stop when paused.

## States
<a id="states"></a>
| State | Behavior | Copy |
|---|---|---|
| Playing / paused | dock card visible, row marked | n/a |
| No song loaded | no dock card; Home shows empty card | "Nothing playing yet" / "Pick a song to get started." |
| Scanning in background | banner at top of content; cached songs stay | "Scanning your music… songs appear as they're found." |
| Search, empty field | hint | "Search your songs, albums and artists." |
| Search, no results | message | "No results" / "Try a different song, album or artist." |
| Unknown tags | file name as title, "Unknown artist" | per FR-11 |
| Empty library | empty-state screen, no dock | see empty-state |

## Accessibility
Rows are one VoiceOver element ("Title, artist, 3 minutes 25"); current row adds "now playing"; dock card labelled "Now playing: title, artist" with Play/Pause and Next; Home button labelled "Home"; equalizer button labelled "Equalizer"; Dynamic Type wraps rows to two lines and the dock card grows; AA contrast on the dock tint (verify dock text against the darker shade).

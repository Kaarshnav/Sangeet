---
tracker_id: ""
type: epic
title: "Browse and find music"
parent: "initiative-sangeet-v1"
covers: ["CAP-3"]
okrs: []
invariants: ["INV-1", "INV-4", "INV-6", "INV-7", "INV-8", "INV-9"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md", "_bmad-output/ux/library/EXPERIENCE.md", "_bmad-output/ux/album-artist-detail/EXPERIENCE.md"]
after: ["epic-library-scan-first-run"]
refined: true
risk: medium
---

# Browse and find music

## Description

A listener browses Home, Songs, Albums, Artists and Folders, opens album and artist pages, and searches, all inside the dock, top bar and theme shell. Source stories: E2 (S2.1-S2.6), UX library and album-artist-detail; Home and theme choice are new.

## Outcome

A listener browses Home, Songs, Albums, Artists and Folders, opens album and artist pages, and searches, all inside the dock, top bar and theme shell.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-4 — Unavailable files:** IF a track file is missing, THEN Sangeet shall show it as Unavailable, skip it in playback and exclude it from counts.
- **INV-6 — Accessibility:** Every screen shall meet AA contrast, VoiceOver labels, Dynamic Type and 44pt touch targets.
- **INV-7 — Rotation:** WHEN the device rotates, Sangeet shall keep audio playing at the same position.
- **INV-8 — No Samsung assets:** Sangeet shall use no Samsung name, logo, icon or font.
- **INV-9 — UX contract:** IF a mockup and its EXPERIENCE.md differ, THEN the builder shall follow the EXPERIENCE.md.

## Requirements

Shell and theme

- **E03-REQ-01 — Dock tabs:** The dock shall show the tabs Home, Library, Playlists and Search, with the active tab as a filled saffron pill.
- **E03-REQ-02 — Now-playing card:** WHILE a song is loaded, the dock shall show a card with cover, title, artist, play/pause, next and a progress line above the tabs.
- **E03-REQ-03 — No song loaded:** WHILE no song is loaded, the dock shall show the tabs only.
- **E03-REQ-04 — Top bar:** Home shall show the Sangeet mark and name at left; other main screens shall show a Home button and the screen title.
- **E03-REQ-05 — Top bar actions:** Every main screen shall show a Settings gear and a ⋯ menu at right, and shall hide the equalizer icon.
- **E03-REQ-06 — Library segments:** The Library tab shall show a segmented control with Songs, Albums, Artists and Folders.
- **E03-REQ-07 — Tab memory:** WHEN the listener returns to a tab, that tab shall show its previous scroll position.
- **E03-REQ-08 — Theme choice:** Sangeet shall offer Light, Dark and System themes, with System as the default.
- **E03-REQ-09 — Theme applies at once:** WHEN the theme changes, by choice or by the system under System, every visible screen shall restyle immediately.
- **E03-REQ-10 — Theme persists:** WHEN Sangeet relaunches, it shall apply the last chosen theme.
- **E03-REQ-11 — Orientation:** Every browse screen shall work in portrait and landscape, with wider rows and a compact bottom dock in landscape, inside safe areas.
- **E03-REQ-12 — Rotation keeps state:** WHEN the device rotates, a browse screen shall keep its scroll position and any open search text.

Songs

- **E03-REQ-13 — Songs list:** The Songs segment shall list all available songs by title, each with 48px cover, title, artist and duration.
- **E03-REQ-14 — Title order:** The Songs segment shall order titles by device-locale rules, accent-aware, without ignoring a leading "The".
- **E03-REQ-15 — Song count and buttons:** The Songs segment shall show the song count with Play all and Shuffle buttons.
- **E03-REQ-16 — Large list:** WHEN the library holds 1,000 songs, the Songs list shall scroll at an average of at least 55 frames per second on an iPhone 12-class device.
- **E03-REQ-17 — Tap replaces queue:** WHEN the listener taps a song in a list, Sangeet shall replace the queue with that list in its visible order and make the tapped song current.
- **E03-REQ-18 — Tap the current song:** WHEN the listener taps the song that is already playing, Sangeet shall keep it playing without restarting.
- **E03-REQ-19 — Current song marking:** The row of the current song shall show pulse bars and a saffron title, and the bars shall stop while paused.
- **E03-REQ-20 — Unavailable rows:** IF a song file is missing, THEN its row shall be greyed with a red "Unavailable" label, and song counts shall exclude it and show "K unavailable" on a separate line.
- **E03-REQ-21 — Late artwork:** WHILE a cover loads or is missing, the row shall show a placeholder tile without moving other rows.
- **E03-REQ-22 — Missing tags:** IF a song lacks a title, artist or album tag, THEN its row shall show the file name, "Unknown artist" or "Unknown album".
- **E03-REQ-23 — Missing duration:** IF a song has no duration or a zero duration, THEN its row shall show "--:--".
- **E03-REQ-24 — Scanning banner:** WHILE a background scan runs, the content shall show "Scanning your music… songs appear as they're found." and keep cached songs visible.

Albums

- **E03-REQ-25 — Albums grid:** The Albums segment shall show a two-column grid of covers with album name and artist.
- **E03-REQ-26 — Album grouping:** Sangeet shall group songs into an album by album name and album artist, and put songs without an album tag in "Unknown album".
- **E03-REQ-27 — Album cover:** An album shall show the cover shared by most of its songs, else the Sangeet mark tile on the saffron gradient.
- **E03-REQ-28 — Compilations:** IF the songs of one album have different artists and no album artist, THEN the album shall show "Various artists" and each song row shall show its own artist.
- **E03-REQ-29 — Album page header:** An album page shall show cover, name, artist in saffron, "year · N songs · M min", Play and Shuffle, and shall omit the year when its tag is missing.
- **E03-REQ-30 — Album track order:** An album page shall list songs by disc, then track number, with songs lacking a track number ordered by file name after numbered ones.
- **E03-REQ-31 — Multi-disc:** IF an album has more than one disc, THEN its page shall show "Disc N" headings and restart numbering per disc.
- **E03-REQ-32 — Single-song album:** IF an album has one song, THEN its page shall read "1 song" and disable Shuffle.
- **E03-REQ-33 — Album to artist:** WHEN the listener taps the artist name on an album page, Sangeet shall open that artist's page.

Artists

- **E03-REQ-34 — Artists list:** The Artists segment shall list each artist with an initial-letter avatar, name and song count.
- **E03-REQ-35 — Artist merging:** Sangeet shall treat artist names that differ only by letter case or surrounding spaces as one artist.
- **E03-REQ-36 — Unknown artist:** IF a song has no artist tag, THEN Sangeet shall list it under a greyed "Unknown artist" that opens like any artist page.
- **E03-REQ-37 — Artist page:** An artist page shall show a cover collage (initial-letter avatar for one album), name, "N albums · M songs", Play, Shuffle, an Albums grid and a Songs list with album names.
- **E03-REQ-38 — Play from detail pages:** WHEN the listener taps Play or Shuffle on an album or artist page, Sangeet shall replace the queue with that page's songs, shuffled for Shuffle.

Folders and search

- **E03-REQ-39 — Folders:** The Folders segment shall show the folders of Documents with song counts and open each folder to its subfolders and songs, with back navigation.
- **E03-REQ-40 — Folder queue:** WHEN the listener taps a song in a folder, Sangeet shall replace the queue with that folder's songs followed by its subfolders' songs.
- **E03-REQ-41 — Folder removed while open:** IF the open folder is removed, THEN Sangeet shall return to the nearest existing parent folder without crashing.
- **E03-REQ-42 — Search field:** The Search tab shall show a field with the hint "Search your songs, albums and artists."
- **E03-REQ-43 — Live filter:** WHEN the listener types, Search shall list matching songs, albums and artists in one list within 300 ms of the last keystroke.
- **E03-REQ-44 — Loose matching:** Search shall match ignoring letter case and accents, and shall match text in any script.
- **E03-REQ-45 — No results:** IF nothing matches, THEN Search shall show "No results" and "Try a different song, album or artist."
- **E03-REQ-46 — Search taps:** WHEN the listener taps a song result, Sangeet shall replace the queue with the result list; WHEN they tap an album or artist, Sangeet shall open its page.

Home

- **E03-REQ-47 — Home greeting:** Home shall show a time-of-day greeting and the line "Pick up the music".
- **E03-REQ-48 — Continue listening:** WHILE a song is loaded, Home shall show a card with cover, title, artist and position that opens Now Playing when tapped.
- **E03-REQ-49 — Nothing playing:** WHILE no song is loaded, the Home card shall read "Nothing playing yet" and "Pick a song to get started."
- **E03-REQ-50 — Recently played carousel:** Home shall show the recently played songs as a carousel and shall hide it while none exist.
- **E03-REQ-51 — Library chips:** Home shall show chips Songs, Albums, Artists, Folders and Favourites that open their screens.
- **E03-REQ-52 — Home tint:** WHILE a song is loaded, the Home background shall take a faint tint from its cover.

Accessibility

- **E03-REQ-53 — Row labels:** Each song row shall read to VoiceOver as one element, "Title, artist, 3 minutes 25", with "now playing" added for the current song.
- **E03-REQ-54 — Dynamic Type:** At the largest Dynamic Type size, rows shall wrap to two lines and no control shall be clipped or hidden.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | App shell, themes and the Songs list | E03-REQ-01 to E03-REQ-24, E03-REQ-53, E03-REQ-54 | INV-1, INV-4, INV-6, INV-7, INV-8, INV-9 | — |
| **S2** | Albums, Artists and their pages | E03-REQ-25 to E03-REQ-38 | INV-4, INV-6, INV-9 | — |
| **S3** | Folders and Search | E03-REQ-39 to E03-REQ-46 | INV-4, INV-6, INV-9 | — |
| **S4** | Home | E03-REQ-47 to E03-REQ-52 | INV-6, INV-9 | — |

## Done when

- A 1,000-track list scrolls smoothly and tapping a song replaces the queue.
- Light, Dark and System themes apply immediately and persist.
- Search filters songs, albums and artists as the user types; the empty result shows a message.
- Home Continue listening and Recently played carousel render real data once their sources exist.

## Boundaries

- Non-goal: sorting (S2.7, moved to v2) and Genres (could).
- Non-goal: search results grouped by type (not designed; v1 shows one list).
- Non-goal: the Settings screen body (Settings epic).
- Touch point: the theme picker control — saved choice and engine built here; owner of the control: epic-settings-about.
- Touch point: tap-to-play audio, mini-player card actions and Now Playing screen — this epic only replaces the queue and shows state; owner: epic-play-music.
- Touch point: song and album ⋯ menu entries Play next, Add to queue, Favourite, Add to playlist — owners: epic-play-music, epic-favourites-recents, epic-playlists.
- Touch point: Recently played data and the Favourites chip target — owner: epic-favourites-recents.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, section E2
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- ux — _bmad-output/ux/library/EXPERIENCE.md
- ux — _bmad-output/ux/album-artist-detail/EXPERIENCE.md

## Notes

- Decision (2026-12-23): Home screen lives in this epic; its Recently played carousel fills in after the favourites and recents epic.
- Decision (2026-12-23): landscape for non-Now-Playing screens uses wider rows and a compact bottom dock (HANDOFF default); left rail not chosen.
- Decision (2026-12-24): tapping a folder song queues that folder plus its subfolders; tapping a search result queues the result list; titles sort by plain locale rules with no "The" rule.
- Decision (2026-12-24): this epic builds the theme system and saves the choice (default System); the picker control ships in the Settings epic.
- Decision (2026-12-24): browse stories wire a tap to "replace queue"; audio and Now Playing are proven in the Play music epic.
- Assumption: "scrolls smoothly" means an average of at least 55 frames per second in a fling on an iPhone 12-class device (E03-REQ-16); no target was set in the sources.
- Assumption: the 300 ms search delay (E03-REQ-43) and the "--:--" duration for missing values (E03-REQ-23) are mechanics chosen here.
- Assumption: folder queue order is the folder's own songs by title, then each subfolder in name order (E03-REQ-40).
- Assumption: an artist is matched by artist tag only, "A feat. B" stays as written (edge-case file S2.4).
- Assumption: album-artist tag handling for compilations works with the chosen tag reader; verify in the build (HANDOFF build notes).
- Open question: Empty folder and folders holding only subfolders have no designed copy; the builder shows the subfolders or an empty list without text (owner: Sally, fresh chat, low stakes).

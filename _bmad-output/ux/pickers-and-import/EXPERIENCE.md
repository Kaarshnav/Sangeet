---
name: Sangeet Pickers and Import
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Pickers and Import: EXPERIENCE

Stories S5.1, S5.2 (add to playlist), S1.5 (Open in… and AirDrop). Inherits [DESIGN.md](../../branding/DESIGN.md); this file wins over [mockups/pickers-and-import.html](mockups/pickers-and-import.html). All are bottom sheets over the current screen with a dimmed scrim.

## Add to playlist
<a id="add-to-playlist"></a>
Opened from any song's ⋯ ("Add to playlist"). Title "Add to playlist", subtitle with the song. List: **＋ New playlist** first, then Favourites and each playlist (cover, name, song count). Tap a playlist: sheet closes, toast "Added to <name>". If the song is already there: the row shows "✓ Added" and "this song is in it"; tapping gives "Already in this playlist" and changes nothing. Unavailable files are not offered.

## New playlist
<a id="new-playlist"></a>
Small sheet: title "New playlist", subtitle "“<song>” will be added to it." (only when opened from a song), name field (auto-focused, max 60 characters), Cancel, **Create** (disabled while the name is empty or only spaces). Error: "Name can’t be empty". Duplicate names are allowed. Result toast: "Created “<name>” with 1 song" (or "Created “<name>”" when opened from Playlists).

## Add songs picker
<a id="add-songs"></a>
Opened from playlist detail "＋ Add songs". Full-height sheet: Cancel, "Add songs", **Add (N)** (disabled until something is picked); search field; song list with round checkboxes (saffron when selected). Songs already in the playlist are greyed and show "In playlist", not selectable (duplicates are blocked, FR-46). Album or artist "Add all to playlist" skips existing songs and reports "Added 8, 2 already in playlist". Result toast: "Added N to <playlist>". Unavailable files never appear.

## Receiving files (Open in… and AirDrop)
<a id="import"></a>
| Case | Sheet | Actions |
|---|---|---|
| New supported files | "Add 3 songs to Sangeet?" with the file list; "From AirDrop or Files. They’ll be copied into your Sangeet folder." | Cancel, **Add 3 songs** → toast "Added 3 songs" |
| File name already exists | "“Song one.mp3” is already in Sangeet" / "What would you like to do?" | **Keep both** (recommended, adds "Song one 2.mp3"), Replace (overwrites; playlists and favourites keep working), Skip; checkbox "Do this for all 2 duplicates". Never overwrites silently. |
| Unsupported file in the batch | "Add 2 songs to Sangeet?" / "1 file can’t be added." with the bad file marked | the file shows "Not supported. Sangeet plays MP3, M4A and FLAC." → toast "Added 2 songs. 1 skipped" |
| All files unsupported | same sheet, primary button replaced by OK | "None of these files can be added." |

## Accessibility
Sheets are modal with focus kept inside; the name field is labelled "Playlist name"; checkboxes read "Selected / Not selected, title"; "In playlist" rows read "Title, already in this playlist, unavailable to select"; Dynamic Type grows rows and buttons; the Create and Add buttons keep a 44pt target.

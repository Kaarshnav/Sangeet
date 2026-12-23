---
name: Sangeet Playlist Detail
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Playlist Detail: EXPERIENCE

Stories S5.1 to S5.5, S6.2 (FR-40 to FR-46, FR-45 unavailable entries). Inherits [DESIGN.md](../../branding/DESIGN.md) and the [library dock](../library/EXPERIENCE.md#dock); this file wins over [mockups/playlist-detail.html](mockups/playlist-detail.html).

## Layout
<a id="layout"></a>
Top bar: back chevron (to Playlists), "Edit" text button, "⋯" playlist menu. Header: 2x2 cover collage (first four available songs; grey tiles when fewer), name, "N songs · M min", and "K unavailable" when any. Actions: **Play**, **Shuffle**, **+ Add songs**. Then song rows. Floating dock stays (Playlists tab active).

## Top bar
<a id="topbar"></a>
The Settings gear sits in the top bar next to ⋯ (and next to Edit on playlist detail), so Settings is reachable from this screen too.

## Rows
<a id="rows"></a>
Normal: 48px cover, title, artist, duration, "⋯". Playing row: pulse bars, saffron title. Unavailable: grey tile, grey title, red "Unavailable" label instead of artist, no duration. Counts and duration at the top **exclude** unavailable entries and show "K unavailable" separately. Decided by user.

## Interactions
<a id="interactions"></a>
| Action | Behavior |
|---|---|
| Tap a song | plays the playlist from that song; unavailable rows are skipped |
| Tap an unavailable row | sheet: "File not found. It may have been deleted or renamed." with Remove and OK |
| Row ⋯ | Play next, Add to queue, Favourite, Add to another playlist, Remove from this playlist ("Removes it here only. The file stays on your iPhone.") |
| Edit | rows show a red − and a ≡ drag handle; drag to reorder; order saved immediately ("Order saved"); Done exits |
| ⋯ top | Rename, Delete playlist (sorting is v2; manual order only) |
| Delete | confirm sheet: "Delete “Road trip”? The songs stay on your iPhone. Only the playlist is deleted." |
| Rename | name trimmed, max 60 characters, empty not allowed ("Name can’t be empty"); duplicate names allowed |
| + Add songs | picker of library songs; duplicates skipped: "Added 8, 2 already in playlist"; single duplicate: "Already in this playlist" |
| Reorder while playing | the current queue is unchanged until the playlist is restarted |

## States
<a id="states"></a>
| State | Behavior | Copy |
|---|---|---|
| Normal | as above | n/a |
| Has unavailable | greyed rows, count line | "1 unavailable" |
| All unavailable | Play and Shuffle disabled | "None of these files can be found, so Play and Shuffle are off." |
| Empty playlist | Play and Shuffle disabled, Edit hidden | "No songs yet" / "Add songs from your library to build this playlist." / Add songs |
| Edit mode | tapping a row does nothing; Done visible | n/a |
| File returns | the entry becomes playable again at the same path | n/a |

## Accessibility
Unavailable rows read "Title, unavailable"; Edit mode rows expose VoiceOver "Move up / Move down" actions in addition to drag; Remove has the label "Remove title from playlist"; red "Unavailable" text uses AA contrast (`#B3261E` light, `#FF8A80` dark); Dynamic Type wraps titles and grows the header.

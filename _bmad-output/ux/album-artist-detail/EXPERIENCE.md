---
name: Sangeet Album and Artist Detail
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/02-requirements.md, ../../sangeet-v1-docs/04-epics-and-stories.md]
---

# Album and Artist Detail: EXPERIENCE

Stories S2.x (Albums and Artists views), FR-10, FR-11. Inherits [DESIGN.md](../../branding/DESIGN.md) and the [library dock](../library/EXPERIENCE.md#dock); this file wins over [mockups/album-artist-detail.html](mockups/album-artist-detail.html).

## Album detail
<a id="album"></a>
Top bar: back, "⋯". Header (centered): 180px cover (28px radius feel, soft shadow), album name, artist name in saffron (tap opens the artist), "year · N songs · M min" (year omitted if the tag is missing), **Play** and **Shuffle**. List: track number (or pulse bars on the playing track), title, duration, "⋯". Multi-disc albums show "Disc 1", "Disc 2" headers with numbering restarting per disc.
Song "⋯": Play next, Add to queue, Favourite, Add to playlist. Header "⋯": Play next, Add to queue, Add all to playlist (duplicates skipped with the playlist message "Added 8, 2 already in playlist").

## Artist detail
<a id="artist"></a>
Header: round collage of up to four album covers (single album: initial-letter avatar), name, "N albums · M songs", **Play** (all songs) and **Shuffle**. Section **Albums**: 2-column grid; tap opens the album. Section **Songs**: all the artist's songs with cover and album name.

## Top bar
<a id="topbar"></a>
The Settings gear sits in the top bar next to ⋯ (and next to Edit on playlist detail), so Settings is reachable from this screen too.

## Rules and states
<a id="states"></a>
| Case | Behavior |
|---|---|
| Single-track album | header says "1 song"; Shuffle disabled |
| Missing album tag | grouped as "Unknown album"; no year |
| Missing artist tag | "Unknown artist" in grey; still opens an Unknown artist page |
| Missing artwork | the Sangeet mark tile on the saffron gradient |
| Compilation (many artists on one album) | decided: the artist line shows "Various artists" (grey, taps open a "Various artists" page listing compilations); each track row also shows its own artist under the title; album-artist tag drives grouping, verify in build |
| Long names | titles truncate to one line in rows, wrap to two in headers |
| Now playing from this album | track number replaced by pulse bars, title in saffron |

## Accessibility
Header button "Artist: name, opens artist"; rows read "Track 3, title, 3 minutes 55"; multi-disc headers are VoiceOver headings; Dynamic Type grows the header and wraps long names.

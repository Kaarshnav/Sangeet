---
id: 2
type: story
title: "Listener browses Albums and Artists"
parent: epic-browse-find-music
covers: [E03-REQ-25, E03-REQ-26, E03-REQ-27, E03-REQ-28, E03-REQ-29, E03-REQ-30, E03-REQ-31, E03-REQ-32, E03-REQ-33, E03-REQ-34, E03-REQ-35, E03-REQ-36, E03-REQ-37, E03-REQ-38]
invariants: [INV-4, INV-6, INV-9]
context: [_bmad-output/ux/album-artist-detail/EXPERIENCE.md, _bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
after: [1]
refined: true
hitl: false
risk: medium
---

# Listener browses Albums and Artists

## Description

A listener opens Albums and Artists, then album and artist pages with Play and Shuffle, including compilations, multi-disc albums and missing tags.

## Requirements

- **E03-REQ-25 — Albums grid:** The Albums segment shall show a two-column grid of covers with album name and artist.
- **E03-REQ-26 — Album grouping:** Sangeet shall group songs by album name and album artist, and file songs without an album tag under "Unknown album".
- **E03-REQ-27 — Album cover:** An album shall show the cover shared by most of its songs, else the Sangeet mark tile.
- **E03-REQ-28 — Compilations:** IF an album's songs have different artists and no album artist, THEN the album shall show "Various artists" and each row its own artist.
- **E03-REQ-29 — Album header:** An album page shall show cover, name, artist, "year · N songs · M min", Play and Shuffle, omitting a missing year.
- **E03-REQ-30 — Track order:** An album page shall order songs by disc, then track number, with unnumbered songs last by file name.
- **E03-REQ-31 — Multi-disc:** IF an album has several discs, THEN its page shall show "Disc N" headings and restart numbering per disc.
- **E03-REQ-32 — Single song:** IF an album has one song, THEN its page shall read "1 song" and disable Shuffle.
- **E03-REQ-33 — Album to artist:** WHEN the listener taps the artist name on an album page, Sangeet shall open that artist's page.
- **E03-REQ-34 — Artists list:** The Artists segment shall list each artist with an initial-letter avatar, name and song count.
- **E03-REQ-35 — Artist merging:** Sangeet shall treat artist names differing only in letter case or surrounding spaces as one artist.
- **E03-REQ-36 — Unknown artist:** IF a song has no artist tag, THEN Sangeet shall list it under a greyed "Unknown artist" that opens like any artist page.
- **E03-REQ-37 — Artist page:** An artist page shall show a cover collage, name, "N albums · M songs", Play, Shuffle, an Albums grid and a Songs list.
- **E03-REQ-38 — Play from pages:** WHEN the listener taps Play or Shuffle on an album or artist page, Sangeet shall replace the queue with that page's songs, shuffled for Shuffle.

## Invariants & Boundaries

- Binding invariants: `INV-4` (unavailable files), `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: the Songs list and shell from story 1.
- Out: the ⋯ menu actions Play next, Add to queue, Favourite and Add to playlist belong to the play, favourites and playlists epics.
- Unavailable songs are excluded from counts and durations on these pages.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-25, 27 | Albums with art, mixed art, no art | Grid of two columns; most common cover; mark tile when none | Component test |
| E03-REQ-26 | Songs with no album tag | One "Unknown album" group | Unit test of grouping |
| E03-REQ-28 | Album whose songs have three artists, no album artist | "Various artists" and per-row artist | Unit and component test |
| E03-REQ-29, 30, 31 | Two-disc album, one song without track number, one without year | Disc headings, numbering restarts, unnumbered last, no year | Component test |
| E03-REQ-32 | One-song album | "1 song", Shuffle disabled | Component test |
| E03-REQ-33 | Tap artist name on album page | Artist page opens | Navigation test |
| E03-REQ-34, 35 | "ABBA" and "abba " tags | One artist, combined song count | Unit test |
| E03-REQ-36 | Song with no artist tag | Greyed "Unknown artist" opens a page | Component test |
| E03-REQ-37, 38 | Artist with four albums; tap Play, then Shuffle | Collage, counts, grid and list; queue replaced, shuffled for Shuffle | Component test, queue unit test |

Verify: Load a library with a two-disc album, a compilation, a one-song album and untagged files; check the labels and headings above and that Play on an artist page queues all that artist's songs.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/epic-browse-find-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/album-artist-detail/EXPERIENCE.md#album
- design — _bmad-output/ux/album-artist-detail/EXPERIENCE.md#artist
- design — _bmad-output/ux/album-artist-detail/EXPERIENCE.md#states
- design — _bmad-output/ux/album-artist-detail/mockups/album-artist-detail.html
- design — _bmad-output/ux/library/EXPERIENCE.md#library

## Notes

- Assumption: album-artist tag handling for compilations depends on the tag reader; confirm in the build.
- Assumption: artists match on the artist tag only; "A feat. B" stays as written.

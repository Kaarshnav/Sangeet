---
id: 4
type: story
title: "Listener starts from Home"
parent: epic-browse-find-music
covers: [E03-REQ-47, E03-REQ-48, E03-REQ-49, E03-REQ-50, E03-REQ-51, E03-REQ-52]
invariants: [INV-6, INV-9]
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md]
after: [1]
refined: true
hitl: false
risk: low
---

# Listener starts from Home

## Description

A listener opens Sangeet on Home and sees Continue listening, a Recently played carousel and library chips. The carousel fills with real data once the favourites and recents epic lands.

## Requirements

- **E03-REQ-47 — Greeting:** Home shall show a time-of-day greeting and the line "Pick up the music".
- **E03-REQ-48 — Continue listening:** WHILE a song is loaded, Home shall show a card with cover, title, artist and position that opens Now Playing when tapped.
- **E03-REQ-49 — Nothing playing:** WHILE no song is loaded, the card shall read "Nothing playing yet" and "Pick a song to get started."
- **E03-REQ-50 — Carousel:** Home shall show recently played songs as a carousel and hide it while none exist.
- **E03-REQ-51 — Library chips:** Home shall show chips Songs, Albums, Artists, Folders and Favourites that open their screens.
- **E03-REQ-52 — Tint:** WHILE a song is loaded, the Home background shall take a faint tint from its cover.

## Invariants & Boundaries

- Binding invariants: `INV-6` (accessibility), `INV-9` (UX contract)
- Must not change: the dock card, which may show the same song as the Home card.
- The Now Playing screen, Recently played data and the Favourites screen are owned by other epics; until they exist, taps on those targets show nothing new and the carousel stays hidden.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-47 | Open Home at 08:00 and 20:00 | Matching greeting and fixed line | Component test with fake clock |
| E03-REQ-48 | Loaded song at 1:12 | Card shows cover, title, artist, position; tap calls open Now Playing | Component test |
| E03-REQ-49 | No song loaded | "Nothing playing yet" card | Component test |
| E03-REQ-50 | Zero, then three recent songs | Carousel hidden, then shown | Component test |
| E03-REQ-51 | Tap each chip | Matching screen opens | Navigation test |
| E03-REQ-52 | Two covers with different colours | Tint changes with the song | Component test |

Verify: Open Home with and without a loaded song and tap each chip; the card, empty card and chip targets behave as listed.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-browse-find-music/epic-browse-find-music.md, section Requirements
- design — _bmad-output/branding/DESIGN.md
- design — _bmad-output/ux/library/EXPERIENCE.md#home
- design — _bmad-output/ux/library/mockups/library.html

## Notes

- Assumption: the carousel is hidden while no recent songs exist; the sources do not design an empty carousel.

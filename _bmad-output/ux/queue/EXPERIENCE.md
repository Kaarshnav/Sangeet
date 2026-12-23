---
name: Sangeet Queue
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Queue: EXPERIENCE

Story S4.4 (FR-28, a Should-have). Opened from the ☰ button on [Now Playing](../now-playing/EXPERIENCE.md); inherits [DESIGN.md](../../branding/DESIGN.md) and the adaptive cover backdrop; this file wins over [mockups/queue.html](mockups/queue.html).

## Layout
<a id="layout"></a>
Full-screen sheet over the blurred cover backdrop (same material as Now Playing). Top: close (⌄), "Queue", "Clear". Then: **Now playing** card (cover, title with pulse bars, artist); **Playing next** (songs the user added, shown only when present); **Next from <source>** (for example "Road trip"), with "Shuffled" when shuffle is on. Rows: cover, title, artist, duration, ⋯, ≡ drag handle. Footer note: "Reordering the queue doesn’t change your playlist."

## Interactions
<a id="interactions"></a>
| Action | Behavior |
|---|---|
| Tap a row | jumps playback to that song |
| Drag ≡ | reorder, within or across the two groups; "Order saved" |
| Row ⋯ | Play next (from "Next from"), Favourite, Remove from queue |
| Clear | confirm sheet: "The current song keeps playing. Upcoming songs are removed from the queue only, not from your library or playlists." |
| Add elsewhere | "Play next" puts a song at the top of Playing next; "Add to queue" puts it at the end of Playing next; the same song may be queued several times |
| Start a new list by tapping a song | the queue is replaced (no prompt) |
| Close | back to Now Playing |

## States
<a id="states"></a>
| State | Behavior | Copy |
|---|---|---|
| Normal | groups as above | n/a |
| Shuffle on | group label shows "Shuffled" | n/a |
| Last song | no upcoming rows; Clear hidden | "That’s the last song" / "Nothing is queued after it. Add songs from your library with “Add to queue”." |
| Nothing up next | same pattern | "Nothing up next" / "Add songs from your library with “Play next” or “Add to queue”." |
| Unavailable files | not shown; skipped in playback | n/a |

## Accessibility
Rows read "Title, artist, position 2 of 5"; reorder exposed as VoiceOver actions "Move up", "Move down", "Move to top"; Dynamic Type wraps rows and the Now playing card grows; text over the backdrop sits on the scrim and glass for AA contrast.

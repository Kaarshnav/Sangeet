---
name: Sangeet Now Playing
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/02-requirements.md, ../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Now Playing: EXPERIENCE

Inherits tokens from [DESIGN.md](../../branding/DESIGN.md); this file wins on conflict with the mockup. Scope: full-screen player (S3.6) plus its controls from S3.9, S4.1-4.3, favourites. iPhone, portrait and landscape.

## Layout
<a id="layout"></a>
Top to bottom (portrait): top bar (collapse, "Now playing", queue) → artwork card (28px radius) → title and artist with favourite heart → glass controls panel: seek bar with elapsed and remaining time; row of shuffle, previous, play/pause, next, repeat; row with speed chip and "+ Playlist".
Landscape: artwork left (about 38%), title and glass panel right; top bar hidden, collapse by swipe down or a back control.
No equalizer control in v1 (v2, FR-60).

## Adaptive backdrop
<a id="backdrop"></a>
Per [DESIGN.md](../../branding/DESIGN.md#colors): blurred cover plus dominant-color wash behind a scrim, crossfade 400 ms on track change. Text and controls live on the glass panel or the scrim. Light covers get a stronger scrim so white text keeps 4.5:1.

## Controls
<a id="controls"></a>
| Control | Tap | Long press / gesture | Notes |
|---|---|---|---|
| Play/Pause | toggle | none | 62px, white on art / saffron when no art |
| Next | next track | jump +30 s (one jump), "+30s" cue | past end goes to next track |
| Previous | within first 3 s: previous track; after 3 s: restart | jump −30 s, "−30s" cue | before 0:00 goes to 0:00 |
| Seek bar | tap or drag to position | | elapsed left, remaining right with minus sign |
| Shuffle | toggle; when on, the icon turns the play-button red (`{colors.primary}`) with a small dot beneath, so state is not shown by color alone | | turning off keeps current track |
| Repeat | cycles off, all, one; same on-state as shuffle | | icon shows state; "one" shows ① |
| Speed chip | opens sheet 0.5, 0.75, 1, 1.25, 1.5, 2× | | pitch preserved; persists across tracks |
| Heart | toggle favourite | | disabled for unavailable tracks |
| + Playlist | opens add-to-playlist sheet | | duplicate in same playlist blocked with message |
| Queue | opens queue view | | queue view is a Should (S4.4), not designed here |
| Collapse | back to library with mini-player | swipe down | playback continues |

## States and microcopy
<a id="states"></a>
| State | What the user sees | Copy |
|---|---|---|
| Playing | pause icon on the main button; seek bar advances | n/a |
| Paused | play button shows ▶; position kept | n/a |
| No artwork | tint background, Sangeet mark on gradient tile as art, filename as title if tag missing | "Unknown artist" |
| File unavailable | art placeholder, controls dimmed, heart disabled | "File not found. It may have been deleted or renamed." |
| Unplayable file | toast at top, auto-skip to next | "Couldn't play this file. It may be damaged. Skipped to the next track." |
| Empty queue | tint screen with mark | "Nothing playing" / "Pick a song from your library to start." / button "Browse library" |
| Restoring session | pulsing mark, never autoplays; ends showing last track paused | none |
| Last track ends, repeat off | stays on last track paused at 0:00 | n/a |
| Dark / light | player over art is the same in both; no-art and empty screens follow the chosen theme (Light, Dark or System) | n/a |

## Accessibility
<a id="a11y"></a>
- VoiceOver labels on every control ("Play", "Pause", "Next track", "Previous track", "Shuffle on", "Repeat all", "Favourite", "Playback speed 1.25 times"). Seek bar is an adjustable element announcing "1 minute 12 of 3 minutes 25".
- Custom actions on Next and Previous: "Skip forward 30 seconds", "Skip back 30 seconds".
- Dynamic Type: title and artist wrap to two lines at accessibility sizes; the artwork shrinks first, controls never shrink below 44pt.
- WCAG AA contrast on all text. Reduce Motion: no backdrop crossfade, no pulse animation.
- Rotation never interrupts audio or loses position.

## Out of scope here
Lock screen and Control Center (iOS-owned layout, S3.3), queue view, mini-player, equalizer (v2), sleep timer (Could).

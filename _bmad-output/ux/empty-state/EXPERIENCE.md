---
name: Sangeet Empty State
status: final
updated: "2026-12-23"
design: ../../branding/DESIGN.md
sources: [../../sangeet-v1-docs/04-epics-and-stories.md, ../../sangeet-v1-docs/05-story-edge-cases.md]
---

# Empty State: EXPERIENCE

Story S1.4 (FR-04, risks R4 and R6). Inherits [DESIGN.md](../../branding/DESIGN.md); this file wins over the mockup ([mockups/empty-state.html](mockups/empty-state.html)).

## Purpose
A first-time user must never think the app is broken. The screen says what Sangeet is, how to add songs in three ways, and which formats work.

## Layout
<a id="layout"></a>
No tab bar and no mini-player: with no music there is nothing to browse, so the screen stays focused on adding songs. The tab bar appears once the first track exists. Body, centered, scrollable: Sangeet mark → headline → one-line promise → "Send songs to your iPhone" with two icon rows (AirDrop *or* Mac with a cable, no boxes, not numbered) → arrow → the destination row (Sangeet folder in Files, the only boxed element) → primary button "Open Files app" → format line. Tint background (`surface-tint`), cards on `surface-base`.

## Content
<a id="content"></a>
| Element | Copy |
|---|---|
| Headline | Add your music to Sangeet |
| Promise | Play the songs stored on your iPhone. No account, no internet. |
| Way A | **AirDrop**: Send songs from a Mac or iPhone. |
| Or | "or" |
| Way B | **Mac with a cable**: Drag songs in through Finder. |
| Final step | **Copy into the Sangeet folder**: Files › On My iPhone › Sangeet |
| Button | Open Files app |
| Formats | Plays MP3, M4A and FLAC |

## States
<a id="states"></a>
| State | Behavior | Copy |
|---|---|---|
| First launch, no files | Full screen above | as Content |
| Scanning in progress | Spinner replaces steps; never show the empty state while scanning | "Scanning your music…" / "Songs will appear as they're found." |
| Only unsupported files | Replace headline and format line | "No supported music found" / "Sangeet found files it can't play. It plays MP3, M4A and FLAC." / "Not supported: OGG, WMA, Opus" |
| Files app can't open | Button hides, fallback note shows | "Couldn't open Files. Open it yourself and look under On My iPhone › Sangeet." |
| Music deleted later | Empty state returns; mini-player disappears | as Content |
| At least one track | Screen disappears, library shows | n/a |

## Accessibility
<a id="a11y"></a>
Content scrolls at large Dynamic Type; the two ways are read as "option 1 of 2"; mark is decorative (hidden from VoiceOver); button has a clear label; contrast AA (primary button `#C93A22` on white text 5.11:1, dark mode `#FF7A5C` with dark text 7.38:1).

## Open
- Whether iOS allows a button that opens the Files app at the app's folder [Verify in build, S1.4]. Fallback above covers it.

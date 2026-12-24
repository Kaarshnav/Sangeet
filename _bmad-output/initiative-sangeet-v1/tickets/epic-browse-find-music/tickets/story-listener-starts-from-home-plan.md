---
title: 'Listener starts from Home'
type: feature
ticket: 'story-listener-starts-from-home'
created: '2026-12-24'
status: built
baseline_revision: 'de061a6ca3117f214b6d02c37802af7859a7cfd9'
route: full
route_source: pinned
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: [_bmad-output/ux/library/EXPERIENCE.md, _bmad-output/branding/DESIGN.md, _bmad-output/ux/library/mockups/library.html]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E03-REQ-47, E03-REQ-48, E03-REQ-49, E03-REQ-50, E03-REQ-51, E03-REQ-52, INV-6, INV-9

**Problem:** The Home tab is a "coming soon" placeholder and the app opens on Library, so a listener has no starting point.

**Approach:** Build the Home screen (greeting, Continue listening card, Recently played carousel, library chips, cover tint) in the shell's Home slot, make Home the initial tab, and give not-yet-built data (recents, position, Now Playing, Favourites) clean props that degrade to hidden or inert.

## Boundaries & Constraints

**Always:** INV-6 (accessibility: labelled card, chips as buttons with 44pt targets, Dynamic Type wrapping); INV-9 (EXPERIENCE.md Home copy and DESIGN.md tokens, light and dark). Reuse Cover, theme, NowPlayingStore, display helpers.

**Never:** Change the dock card. Implement Now Playing, Recently played storage, Favourites screen, playlists or playback. Add dependencies. Show an empty carousel.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-47 | Greeting | Clock 08:00, then 20:00 | "Good morning" / "Good evening" plus "Pick up the music" | Afternoon 12:00-16:59 |
| E03-REQ-48 | Song loaded | Song at 1:12 of 3:25 | Card with cover, title, artist, position; tap calls open Now Playing | Blank tags use fallbacks; no handler means tap does nothing |
| E03-REQ-49 | Nothing loaded | No current song | "Nothing playing yet" / "Pick a song to get started." | Card not tappable |
| E03-REQ-50 | Carousel | 0 then 3 recent songs | Hidden, then shown with 3 items; item tap plays from the carousel | Unavailable songs omitted |
| E03-REQ-51 | Chips | Tap Songs, Albums, Artists, Folders, Favourites | First four open Library on that segment (page stack cleared); Favourites calls its handler and shows nothing new | Missing handler is inert |
| E03-REQ-52 | Tint | Two songs with different covers; then none | Home background tint differs per cover; plain page colour with no cover | Tint stays faint (low-alpha mix) |
| INV-9 | First open | App starts with a library | Home is the active tab | n/a |

</frozen-after-approval>

## Code Map

- `src/ui/shell/AppShell.tsx` -- Home slot, tab state, segment selection
- `src/ui/shell/tabs.ts` -- INITIAL_TAB
- `src/ui/songs/Cover.tsx`, `src/ui/songs/useNowPlaying.ts` -- reused
- `src/domain/services/songs.ts` -- display helpers, formatDuration
- `__tests__/appShell.test.tsx` -- asserts the placeholder and initial tab

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/services/home.ts` -- greetingFor(date), coverTint(artPath) pure helpers -- testable without UI
- [x] `src/ui/home/HomeTab.tsx` -- greeting, card, carousel, chips, tint -- the story UI
- [x] `src/ui/shell/AppShell.tsx`, `tabs.ts` -- mount Home, chip navigation, INITIAL_TAB home, extension props -- wiring
- [x] `__tests__/homeScreen.test.tsx`, `__tests__/appShell.test.tsx` -- tests for every matrix row; update old placeholder test
- [ ] Device check (hitl): VoiceOver, Dynamic Type, tint look on real covers

**Acceptance Criteria:**
- E03-REQ-47..52: WHEN Home renders in each matrix state, the system shall show the listed output.
- WHEN the shell starts, the system shall open on Home.
- WHILE a song is loaded, the dock card shall remain unchanged.

## Implementation Notes

- No new dependencies. `HomeTab` is rendered in the shell's Home pane; `AppShell` takes an optional `home` prop (`recent`, `positionMs`, `onOpenNowPlaying`, `onOpenFavourites`, `now`) as the extension point for epics 4 and 5. Absent means: carousel hidden, position 0:00, card and Favourites chip inert.
- INITIAL_TAB is now Home. The three older shell test suites start from the Library tab through their mount helper; the old "home-slot" assertion now checks `home`.
- Tint: JS cannot read cover pixels without a native module, so `coverTint` derives a stable hue from the cover path at 10% alpha, drawn as an overlay over the page colour. Different covers give different tints, but it is not the cover's true dominant colour; epic 4's adaptive backdrop can replace `coverTint`.
- Carousel taps call `NowPlayingStore.playFrom` (queue = carousel, as other lists); no audio. Unavailable songs are omitted. Greeting: 05:00-11:59 morning, 12:00-16:59 afternoon, else evening.
- Chips Songs/Albums/Artists/Folders select the Library segment, clear the page stack and switch tab.
- Results: tsc clean, lint clean, 28 suites / 264 tests pass, Simulator build succeeded.
- Not verified here (device, hitl): VoiceOver, Dynamic Type, how the tint looks on real covers, dark mode.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): 6 findings patched, 5 deferred or rejected.

| Verdict | Route | Finding and evidence |
|---|---|---|
| medium | patch | Continue card spoken label was malformed at position 0 and VoiceOver read the position twice (REQ-48, INV-6); label built from parts that exist, visible text hidden. |
| medium | patch | Continue card and Favourites chip were announced as working buttons with no handler; now disabled until a handler exists. |
| medium | patch | Greeting stayed stale after resuming later in the day (REQ-47); recomputed on foreground and when Home is selected; invalid Date guarded. |
| low | patch | Section titles lacked header role; carousel did not wrap at large text; recents could hold duplicates or removed songs. Test for the inert card now presses it. |
| low | defer | Tint is a hash of the cover path, not its real colour (REQ-52); Epic 4's adaptive backdrop can replace `coverTint`. |
| low | defer | Small hours (00:00 to 04:59) read "Good evening"; the contract only gives the afternoon range. |
| low | rejected | Chip tap drops a page opened from Search (contract says the stack is cleared); Folders chip first mount cost; Continue prefix wording not in contract. |

## Verification

**Commands:**
- `npx tsc --noEmit` -- clean
- `npm run lint` -- clean
- `npm test` -- all pass
- `xcodebuild -workspace ios/Sangeet.xcworkspace -scheme Sangeet -sdk iphonesimulator build` -- succeeds

**Manual checks (if no CLI):**
- On device: Home with and without a loaded song; tap each chip.

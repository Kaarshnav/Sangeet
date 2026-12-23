---
name: Sangeet
description: Offline-first, private iPhone music player. Clean, light, airy; the album art supplies the color and saffron is the single brand accent.
status: final
updated: "2026-12-23"
colors:
  brand-saffron: '#E8452C'
  primary: '#C93A22'
  on-primary: '#FFFFFF'
  surface-base: '#FFFFFF'
  surface-tint: '#FFF4EE'
  ink-primary: '#1C1B1F'
  ink-secondary: '#6B6460'
  border-hairline: '#EDE6E1'
  critical: '#B3261E'
  brand-saffron-dark: '#FF8264'
  primary-dark: '#FF8264'
  on-primary-dark: '#1A100C'
  surface-base-dark: '#14110F'
  surface-raised-dark: '#221D1A'
  ink-primary-dark: '#F4EEE9'
  ink-secondary-dark: '#A39A93'
  border-hairline-dark: '#2A2421'
  critical-dark: '#FF8A80'
typography:
  display:
    fontFamily: 'SF Pro Display, system-ui, sans-serif'
    fontSize: 34px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  title:
    note: 'Platform native: iOS Title 2'
  body:
    note: 'Platform native: iOS Body'
  meta:
    note: 'Platform native: iOS Footnote'
  script-devanagari:
    fontFamily: 'Noto Sans Devanagari, Kohinoor Devanagari, sans-serif'
    fontWeight: 500
rounded:
  sm: 8px
  md: 14px
  lg: 20px
  xl: 28px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '5': 24px
  '6': 32px
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.full}'
  now-playing-card:
    backgroundColor: '{colors.surface-tint}'
    rounded: '{rounded.xl}'
  glass-controls-panel:
    backgroundColor: 'translucent surface over artwork blur'
    rounded: '{rounded.xl}'
  mini-player:
    backgroundColor: '{colors.surface-base}'
    rounded: '{rounded.lg}'
  list-row:
    textColor: '{colors.ink-primary}'
    separator: '{colors.border-hairline}'
---

## Brand & Style

Sangeet is a calm, private music player: no accounts, no ads, no internet. The look is clean and light in the spirit of Apple Music, with the layout structure of Samsung Music (tabbed library, mini-player, large rounded art card, frosted controls). Airy spacing, big artwork, one warm accent.

## Colors

- **Brand saffron (`#E8452C`)** is for the logo and large graphic fills only; it is 3.95:1 on white, so it never carries small text.
- **Primary (`#C93A22`)** is the interactive accent for buttons, links, active tab and progress (5.11:1 on white with white text; 4.72:1 on the tint).
- **Surface tint (`#FFF4EE`)** is the warm background for cards and the now-playing screen.
- **Ink (`#1C1B1F`, secondary `#6B6460`)** is 15.85:1 and 5.81:1 on white.
- **Page background:** app screens use `surface-tint` (`#FFF4EE`) as the page color in light mode and `surface-base-dark` in dark mode; `surface-base` white is for cards and sheets.
- **Dock:** the floating dock is a slightly darker shade of the current page color (10% toward a warm brown in light mode, 7% toward white in dark mode), with the now-playing card a lighter inset panel and a visible gap above the tabs. The active tab is a filled `primary` pill.
- **Critical** (`#B3261E` light 6.05:1 on tint, `#FF8A80` dark 8.24:1): destructive actions and "Unavailable" labels only.
- **Dark mode:** warm charcoal `#14110F`, cards `#221D1A`, accent `#FF8264` (7.73:1), button text `#1A100C` on accent (7.68:1), ink `#F4EEE9` (16.34:1), secondary `#A39A93` (6.81:1). Theme is user-selectable: Light, Dark or System (default).
- **Adaptive artwork backdrop (yes, it changes per album):** on the now-playing screen the background is derived from the current cover: a blurred, enlarged copy of the art plus a dominant color wash, crossfaded over 400ms when the track changes (like the Samsung lock-screen widget). Outside the now-playing screen, surfaces stay white/tint.
- Backdrop rules: pick the dominant color, clamp its lightness so it never goes near pure white or black, and add a scrim. Choose light or dark text from the measured luminance of the result so text stays at 4.5:1 or better.
- Brand saffron stays the fixed accent (play button, progress) and never takes on the art's color; the art colors only the background. If saffron clashes with the backdrop (similar hue or under 3:1), the progress bar and play button switch to white or ink.
- Fallback: no artwork means the `surface-tint` backdrop with the Sangeet mark as placeholder art.
- WCAG AA contrast is applied on all text above; text over album art goes on the glass panel, never directly on the art.

## Typography

iOS system fonts (SF Pro) for Latin text, honoring Dynamic Type. Noto Sans Devanagari for संगीत and any Hindi text. The "Sangeet" wordmark uses bold, tight tracking.

## Layout & Spacing

4pt base scale. Screen margins 16px; art card inset 24px. Portrait first, landscape supported on iPhone.

## Elevation & Depth

Flat by default. Depth comes from one translucent glass panel (controls over the blurred, adaptive artwork backdrop) and a faint hairline; no heavy shadows.

## Shapes

Generous radii: 28px art card and controls panel, 20px mini-player, 14px list thumbnails, full-round for primary buttons and play.

## Components

- **Now-playing card:** large rounded artwork, centered title (bold) and artist (secondary), then a glass controls panel with seek bar, times, shuffle, previous, play/pause, next, add.
- **Mini-player:** artwork thumb, title, play/pause, tappable to expand.
- **List row:** 48px artwork thumb, title and artist, hairline separator, no heavy dividers.
- **Logo equalizer motion:** the pulse mark may animate as the "now playing" indicator; the app icon stays still.

## Do's and Don'ts

- Do keep one accent and let artwork carry color.
- Do put text on glass or solid surfaces, not raw artwork.
- Don't use Samsung names, icons or assets.
- Don't use saffron `#E8452C` for small text.
- Don't add gradients to UI surfaces (the app icon gradient is the only one).

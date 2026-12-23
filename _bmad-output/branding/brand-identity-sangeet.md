---
title: "Sangeet Brand Identity"
template: brand-identity
version: 1.0.0
category: ux-strategy
description: "Reusable corporate branding package: logos, DESIGN.md tokens, BRAND.md rules, and interactive brand book."
not_for: "Single-product UI screens and state flows (`ux-system`, `ux-epic`); marketing website page structure (`website-design`); brownfield UI usability audit (`ux-audit`)."
agents: [bmad-agent-ux-designer]
companions: [DESIGN.md, BRAND.md]
facilitation_order: [brand-essence-and-positioning, comp-and-aesthetic-direction, logo-and-mark-system, color-and-typography-system, voice-and-imagery, brand-applications-and-bmad-reuse, open-questions]
guidance: /Users/rue8qbh/DF/colruyt/musicApp/.agents/skills/bmod-method/doc-templates/guidance-method.md
rubric: /Users/rue8qbh/DF/colruyt/musicApp/.agents/skills/bmod-method/doc-templates/rubric-ux.md
output: "{output_folder}/branding"
view: always
status: final
created: "2026-12-23"
updated: "2026-12-23"
mode: freeform
---

# Sangeet Brand Identity

## Table of Contents

- [Brand essence and positioning](#brand-essence-and-positioning)
- [Comp and aesthetic direction](#comp-and-aesthetic-direction)
- [Logo and mark system](#logo-and-mark-system)
- [Color and typography system](#color-and-typography-system)
- [Voice and imagery](#voice-and-imagery)
- [Brand applications and BMad reuse](#brand-applications-and-bmad-reuse)
- [Open questions](#open-questions)

## Brand essence and positioning
- Sangeet (संगीत): a private, offline-first iPhone music player. Tagline: "Every beat, offline."
- Feel: clean and light like Apple Music; layout from Samsung Music, no Samsung assets.
- Personality: warm, not loud; simple, not bare; private, not secretive.
- Refuses: Samsung look-alikes, dense list rows, heavy tinted backgrounds outside now-playing, generic purple-gradient AI styling. [ASSUMPTION: the dense/heavy avoidance was suggested by Sally; user was unsure]

## Comp and aesthetic direction
- Comp: Samsung Music lock-screen widget: large rounded art card, centered title/artist, frosted controls panel. Kept: that structure, and the background that adapts to the album cover. Changed: lighter and airier outside now-playing.
- Taste dials: density low, warmth medium-high, motion subtle (pulse-line animation), variance low.
- Accessibility: WCAG AA contrast applied (user: "maybe"). [ASSUMPTION]

## Logo and mark system
- Chosen: **Pulse + bindu** (3f): one sound/heartbeat line ending in a bindu dot. Asset: [logos/sangeet-mark.svg](logos/sangeet-mark.svg). Replaces the earlier shirorekha-bars direction.
- Link to name and music: the line is a heartbeat and a sound wave; the dot is the Devanagari bindu (ं) from सं.
- Lockup: mark + "Sangeet" + small "संगीत". Tagline (chosen): "Every beat, offline."
- Clear space, minimum size, mono and misuse rules: see [BRAND.md](BRAND.md).

## Color and typography system
- Palette: saffron on white (chosen). Brand saffron `#E8452C` for logo and large fills; interactive `#C93A22`; tint `#FFF4EE`; full light and dark tokens in [DESIGN.md](DESIGN.md).
- Now-playing background adapts to the album cover (blurred art plus dominant color, crossfade); the saffron accent stays fixed.
- Type: iOS system font (SF Pro) plus Noto Sans Devanagari for Hindi. [ASSUMPTION: user did not answer the font question]

## Voice and imagery
Plain, warm, short; album art is the hero imagery. Do/Don't table in [BRAND.md](BRAND.md).

## Brand applications and BMad reuse
- App icon: white pulse mark on a saffron gradient tile. Store page: add the Hindi line "हर धड़कन में संगीत" if wanted.
- Reuse: set `modules.core-tools.design_system` to `_bmad-output/branding/DESIGN.md` through the `bmad` skill so UX runs and builds inherit it.

## Open questions
- Trademark/name check for "Sangeet" in the App Store. Owner: user. Before release.
- Logo is a sketch: refine curve, check legibility at 32px, convert text to outlines if any font is used. Owner: Sally/designer.
- Does saffron clash with some covers? Rule in DESIGN.md covers it; test on real artwork.

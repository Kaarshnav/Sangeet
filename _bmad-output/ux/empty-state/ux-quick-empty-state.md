---
title: "Sangeet Empty State: Quick UX Spec"
template: ux-quick
version: 1.0.0
category: ux-product
description: "Lightweight single-flow UX spec for the Sangeet first-run empty library."
agents: [bmad-agent-ux-designer]
companions: [EXPERIENCE.md]
status: final
created: "2026-12-23"
updated: "2026-12-23"
---

# Sangeet Empty State: Quick UX Spec

## Goal and surfaces
Library screen when there are no tracks (S1.4). Contract: [EXPERIENCE.md](EXPERIENCE.md). Mockup: [mockups/empty-state.html](mockups/empty-state.html). iPhone, tokens from [DESIGN.md](../../branding/DESIGN.md).

## Key flow
Meera installs Sangeet and opens it. She sees "Add your music to Sangeet" and three ways in. She taps Open Files app, copies songs, returns; the scan runs ("Scanning your music…") and the library fills in. Failure branch: Files can't be opened, so the note shows where to go by hand.

## States and microcopy
See [EXPERIENCE.md#states](EXPERIENCE.md#states).

## Visual direction and mockups
Warm tint background, brand mark in saffron, white step cards, one saffron button. No album-art backdrop here (nothing playing).

## Open questions
- Can iOS open Files at the Sangeet folder from a button? Owner: build, [Verify]. Fallback is designed.

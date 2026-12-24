---
tracker_id: ""
type: epic
title: "Foundation and risk spikes"
parent: "initiative-sangeet-v1"
covers: ["CAP-1"]
okrs: ["OKR-2"]
invariants: ["INV-1", "INV-2", "INV-5"]
sources: ["_bmad-output/sangeet-v1-docs/04-epics-and-stories.md", "_bmad-output/sangeet-v1-docs/05-story-edge-cases.md", "_bmad-output/ux/HANDOFF.md"]
companions: ["_bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md", "_bmad-output/branding/DESIGN.md"]
after: []
refined: true
risk: high
---

# Foundation and risk spikes

## Description

A running iPhone app skeleton, a visible Sangeet folder in Files, and written proof that audio playback, tag reading and the database work before screens are built. Source stories: E0 (S0.1-S0.5). The skeleton, database layer and spike harness are already built and simulator-checked ([plan-1-foundation-spikes.md](../../plan-1-foundation-spikes.md)); this epic carries what is left: proof on a real iPhone and the hardening the review deferred.

## Outcome

A running iPhone app skeleton, a visible Sangeet folder in Files, and written proof that audio playback, tag reading and the database work before screens are built.

## Invariants

- **INV-1 — Offline:** Sangeet shall make no network requests and contain no ad or analytics SDKs.
- **INV-2 — Relative paths:** Sangeet shall store every track path relative to the Documents folder.
- **INV-5 — Unplayable files:** IF a file is damaged or unplayable, THEN Sangeet shall skip it, show a short message and not crash.

## Requirements

Device proof

- **E01-REQ-01 — Folder in Files:** WHEN the app has been installed and launched once on an iPhone, the Files app shall list On My iPhone, Sangeet.
- **E01-REQ-02 — Copied files seen:** WHEN files are copied into the Sangeet folder in Files, the app shall list them without a rebuild.
- **E01-REQ-03 — Open Files result:** The playback report shall record whether the app can open Files at the Sangeet folder.
- **E01-REQ-04 — Play each format (OKR-2):** WHEN an MP3, an M4A and a FLAC file are played on an iPhone, each shall play with sound.
- **E01-REQ-05 — Background playback (OKR-2):** WHILE the screen is locked or another app is open, the test song shall keep playing.
- **E01-REQ-06 — Lock screen and headphones:** The lock screen and Control Center shall show title, artist and art, and play, pause, next, previous and headphone buttons shall work.
- **E01-REQ-07 — Interruptions:** WHEN a call, Siri, an alarm or another app's audio interrupts playback, the report shall record whether playback paused and whether it resumed.
- **E01-REQ-08 — Speed at both ends:** WHILE speed is 0.5x or 2.0x, pitch shall stay natural and the lock-screen progress shall match the app.
- **E01-REQ-09 — Lock-screen 30-second jump:** The playback report shall record whether iOS offers a 30-second jump on the lock screen.
- **E01-REQ-10 — Scan 1,000 files:** WHEN 1,000 mixed MP3, M4A and FLAC files are scanned, the report shall record total time, peak memory and whether the screen stayed responsive.
- **E01-REQ-11 — Tags per format:** The scan shall read title, artist, album artist, album, track, disc, genre, duration and art for each of MP3, M4A and FLAC.
- **E01-REQ-12 — Bad files skipped (INV-5):** IF a file is corrupt, truncated or zero bytes, THEN the scan shall skip it, record the error and not crash.
- **E01-REQ-13 — Database survives a kill:** WHEN rows are written and the app is force-quit and reopened on an iPhone, the rows shall remain.
- **E01-REQ-14 — Measurements trustworthy:** The spike harness shall sample peak memory on a timer, separate cold from warm art cache, and set the pitch algorithm it reports.
- **E01-REQ-15 — Test set:** The repository shall hold a generator that builds the 1,000-file test set.
- **E01-REQ-16 — Result per format:** Each report shall hold a pass or fail with a note for every check and format, with no row left as pending.
- **E01-REQ-17 — Verdicts:** Each report shall record whether to keep the audio library and the tag reader, and amend AD-4 or AD-8 in place when the evidence disagrees.
- **E01-REQ-18 — Failure path:** IF a format, speed or lock-screen check fails, THEN the report shall name the failure and the build shall try the AVAudioEngine fallback named in AD-4 before any format leaves v1.

Hardening

- **E01-REQ-19 — Malformed tags (INV-5):** WHEN the tag reader meets a malformed or fuzzed file, the app shall skip that file and keep running.
- **E01-REQ-20 — Compressed frames:** The tag reader shall read ID3v2 frames that use compression.
- **E01-REQ-21 — Licence recorded:** The repository shall state the TagLib licence chosen and ship a NOTICE file naming it.
- **E01-REQ-22 — Pinned source:** The TagLib source fetched at pod install shall be pinned by commit or checksum.
- **E01-REQ-23 — Case folding:** IF the iPhone file system treats names that differ only in non-ASCII letter case as one file, THEN Sangeet shall hold one track row for them.
- **E01-REQ-24 — Checks stay green:** WHEN hardening is done, TypeScript, lint, Jest and the Simulator build shall pass.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Prove playback, Files folder, tag reading, 1,000-file scan and the database on a real iPhone | E01-REQ-01 to E01-REQ-18 | INV-1, INV-2, INV-5 | OKR-2 |
| **S2** | Harden the tag reader and its supply chain before real libraries are scanned | E01-REQ-19 to E01-REQ-24 | INV-1, INV-2, INV-5 | — |

## Done when

- A real iPhone plays MP3, M4A and FLAC in the background with lock-screen controls, and the chosen audio library is written down.
- 1,000 mixed files scan with tags and art read, with time, peak memory and UI responsiveness recorded.
- Rows survive a force-quit on the device and the schema keeps versioned migrations.
- A fuzzed set of malformed files scans without a crash, and the TagLib licence, pin and NOTICE are in place.

## Boundaries

- Non-goal: any finished screen; screens start in the next epics.
- Non-goal: equalizer (v2).
- Non-goal: a Debug and Release split of the local-networking plist key; owned by epic-release-readiness.
- Non-goal: automatic database backup.

## References

- parent — _bmad-output/initiative-sangeet-v1/initiative-sangeet-v1.md, section Capabilities
- stories — _bmad-output/sangeet-v1-docs/04-epics-and-stories.md
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md
- ux — _bmad-output/ux/HANDOFF.md, section Screen inventory
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-4, AD-8, AD-9)
- plan — _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md

## Notes

- Decision (2026-12-24): the built scaffold, database layer and harness (S0.1, S0.2 build, S0.5) stay as accepted in plan-1; stories cover only device proof and the deferred hardening. Hardening gates epic 2 because scans read user libraries.
- Decision (2026-12-24): if a format or lock-screen check fails on device, the AVAudioEngine fallback is tried before a format is dropped from v1 (user delegated the call).
- Decision (2026-12-24): the local-networking plist key moves to epic-release-readiness; the other deferred plan items are covered here.
- Assumption: enabling zlib for compressed ID3v2 frames is the fix for E01-REQ-20; the builder may pick another way that meets the requirement.
- Assumption: the TagLib licence choice (MPL or LGPL) is the builder's call, recorded in the NOTICE, unless the user says otherwise.
- Open question: Does Open Files at the Sangeet folder work on iOS? Answered on device by E01-REQ-03 (S1.4 fallback text exists).

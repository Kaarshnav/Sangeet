---
id: 1
type: story
title: "Developer proves playback, tags and data on a real iPhone"
parent: epic-foundation-spikes
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-09, E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15, E01-REQ-16, E01-REQ-17, E01-REQ-18]
okrs: [OKR-2]
invariants: [INV-1, INV-2, INV-5]
context: [docs/spike-s0-3-playback.md, docs/spike-s0-4-tags-scan.md, _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md, _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md]
after: []
refined: true
hitl: true
risk: high
---

# Developer proves playback, tags and data on a real iPhone

## Description

A developer runs the debug spike harness on a physical iPhone, fixes the harness gaps that would skew results, and writes per-format results and verdicts into the two spike reports. A person owns the iPhone, signs the build and runs the manual checks.

## Requirements

- **E01-REQ-14 — Measurements trustworthy:** The spike harness shall sample peak memory on a timer, separate cold from warm art cache, and set the pitch algorithm it reports.
- **E01-REQ-15 — Test set:** The repository shall hold a generator that builds the 1,000-file test set.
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
- **E01-REQ-16 — Result per format:** Each report shall hold a pass or fail with a note for every check and format, with no row left as pending.
- **E01-REQ-17 — Verdicts:** Each report shall record whether to keep the audio library and the tag reader, and amend AD-4 or AD-8 in place when the evidence disagrees.
- **E01-REQ-18 — Failure path:** IF a format, speed or lock-screen check fails, THEN the report shall name the failure and the build shall try the AVAudioEngine fallback named in AD-4 before any format leaves v1.

## Invariants & Boundaries

- Binding invariants: `INV-1` (offline), `INV-2` (relative paths), `INV-5` (unplayable files)
- Must not change: the scaffold, database layer and ports accepted in plan-1.
- Out: finished screens, the scan feature, the playback service (later epics); hardening of the tag reader (story 2).
- Never write a result without device evidence; the harness stays Debug-only.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-14, 15 | Run the generator; run the scan spike | 1,000 files built; report shows timer-sampled peak memory and cold and warm art timings | Script run, harness run on device |
| E01-REQ-01, 02, 03 | Fresh install, launch once, copy files in Files | Sangeet folder listed; files appear in the harness; Open Files outcome written down | Manual on device |
| E01-REQ-04, 05 | Play one MP3, M4A and FLAC; lock screen; switch apps | All three play; audio continues | Manual on device |
| E01-REQ-06 | Lock screen, Control Center, headphone buttons | Title, artist, art shown; five controls work | Manual on device |
| E01-REQ-07 | Call, Siri, alarm, other app's audio | Pause and resume behaviour recorded per case | Manual on device |
| E01-REQ-08, 09 | Speed 0.5x and 2.0x on each format; look for a jump button | Natural pitch; progress matches; jump result recorded | Manual on device |
| E01-REQ-10, 11, 12 | Scan 1,000 files including corrupt, truncated, zero-byte and 10 MB art files | Times, memory, tags per format; bad files skipped with errors | Harness run on device |
| E01-REQ-13 | Write rows, force-quit, reopen | Rows still present | Harness run on device |
| E01-REQ-16, 17, 18 | Open both reports | No pending rows; verdict lines; failures name the fallback | Document review |

Verify: Open both spike reports in `docs/` and see every row marked pass or fail with a note, plus a verdict for the audio library and the tag reader.

## References

- parent — _bmad-output/initiative-sangeet-v1/tickets/epic-foundation-spikes/epic-foundation-spikes.md, section Requirements
- architecture — _bmad-output/sangeet-v1-docs/arch-spine-sangeet/arch-spine-sangeet.md (AD-4, AD-8)
- edge cases — _bmad-output/sangeet-v1-docs/05-story-edge-cases.md, sections S0.2 to S0.5
- report — docs/spike-s0-3-playback.md
- report — docs/spike-s0-4-tags-scan.md
- plan — _bmad-output/initiative-sangeet-v1/plan-1-foundation-spikes.md

## Notes

- hitl steps: the person signs the build, installs it on an iPhone 12-class device, copies the test set, runs the manual checks and fills the reports.
- Check beyond criteria (risk high): repeat the lock-screen check after 30 minutes paused, then resume from the lock screen.
- Decision (2026-12-24): on a failed check the AVAudioEngine fallback is tried before a format is dropped from v1.

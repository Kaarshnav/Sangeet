# Sangeet — Technical Constraints, Risks and First Steps

Status: Draft v1. Items tagged **[Unverified]** come from the analyst's memory and must be checked by the developer or architect before relying on them.

## 1. Fixed decisions
- iOS only, iPhone 12 and newer.
- Bare React Native CLI with TypeScript. Not Expo.
- Audio from the app's own `Documents` folder only.
- Formats: MP3, M4A, FLAC.
- Offline only: no ads, accounts, cloud or internet use.

## 2. How the file folder works on iOS
- Each app has a private `Documents` folder.
- In `Info.plist`, set `UIFileSharingEnabled` = YES and `LSSupportsOpeningDocumentsInPlace` = YES. The folder then shows in the Files app under *On My iPhone → [App name]* and in Finder on a Mac. **[Unverified]** Check the behaviour on a real device.
- The user copies files in with the Files app, AirDrop, Finder, or "Open in…" from other apps.
- The app must rescan, because users can add or delete files while the app is closed.
- The container's absolute path can change between app updates. Store relative paths.

## 3. Technical areas the app depends on
| Area | Need | Candidate (to be verified) |
|---|---|---|
| Audio playback | Background playback, lock-screen controls, speed change, MP3/M4A/FLAC | `react-native-track-player` **[Unverified]** FLAC and speed with pitch correction |
| File access | Scan folders, read file info | A React Native file-system library (for example `react-native-fs`) **[Unverified]** |
| Tag reading | Title, artist, album, art from ID3 or MP4 tags | Needs testing. Choose after a spike. **[Unverified]** |
| Local storage | Library cache, playlists, favourites, recents | SQLite (recommended), or MMKV for simple settings |
| Navigation | Tabs and screens | React Navigation |
| iOS native | Background Audio capability, `MPNowPlayingInfoCenter`, `MPRemoteCommandCenter` | Usually handled by the audio library |

## 4. Risks
| # | Risk | Likelihood / Impact | Mitigation |
|---|---|---|---|
| R1 | Background playback, speed control or lock-screen controls do not work well with the chosen library | Medium / High | Build a proof of concept first, on a real iPhone. The Simulator is not reliable for this. |
| R2 | FLAC support or pitch-preserving speed change is missing in the chosen library | Medium / Medium | Check in the proof of concept. Fall back to a native module if needed. |
| R3 | Tag reading is slow or unreliable on large libraries | Medium / Medium | Test with at least 1,000 files. Cache results in the database. |
| R4 | Empty first run confuses users ("the app is broken") | High / High | Clear empty-state screen (FR-04). Test with someone who has never seen the app. |
| R5 | App Store rejection or complaint for copying Samsung's look | Low / High | Borrow layout only. Own name, icon, colours and assets. Review Apple's App Store guidelines on copycats and the Samsung brand before submission. **[Unverified]** |
| R6 | Users with other formats (OGG, WMA, Opus) leave bad reviews | Medium / Low | State supported formats on the empty-state screen and the App Store page. |
| R7 | React Native's minimum iOS version is higher than iPhone 12's launch version, or an audio library lags behind React Native releases | Low / Medium | Confirm versions when scaffolding. Pin versions. |
| R8 | The market already has good alternatives | Unknown / High | Competitor check before launch. |
| R9 | **Now a v2 risk.** The equalizer is planned for v2, but the chosen playback library may not offer an equalizer. iOS needs audio processing with `AVAudioEngine` (for example `AVAudioUnitEQ`). Combining this with background playback, lock-screen controls and speed change may need a custom native module in Swift or Objective-C. **[Unverified]** | High / High | For v1, prefer a playback library that can later be extended or swapped, and keep playback behind one internal interface in the app so a custom engine can replace it without rewriting the screens. Optionally check in the spike (S0.3) whether the library offers any audio-processing hook. |

## 5. Recommended first steps (in order)
1. **Set up BMad.** The project has no `_bmad/` folder yet, so agent scripts and templates do not run. Run the `bmad` skill's setup.
2. **Scaffold** a bare React Native CLI project with TypeScript. Confirm the iOS deployment target and iPhone 12 support. Install Xcode and CocoaPods if missing.
3. **Proof of concept (spike).** On a real iPhone: put an MP3, M4A and FLAC into the app's folder via the Files app. Scan the folder, read tags and play them. Check background playback, lock-screen controls, headphone controls, speed change, interruptions. (The equalizer is v2, but note in the result whether the library could support one later, R9.) Report what works.
4. **Decide** the libraries and the database from the spike results.
5. **Build** in this order: file scan and database, library screens, player and mini-player, playlists and favourites and recents, empty state, polish.

## 6. Suggested hand-offs
- Architecture and library choices: Winston (`bmad-agent-architect`).
- Screens and visual design: Sally (`bmad-agent-ux-designer`). Brief her to follow the Samsung Music layout without its branding.
- Detailed requirements and stories: John (`bmad-agent-pm`) and Sofia (`bmad-agent-po`).
- Code: Amelia (`bmad-agent-dev`).

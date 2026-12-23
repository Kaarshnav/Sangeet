# Sangeet — Product Brief

Status: Draft v1 (written by Mary, Business Analyst). Decisions below come from the product owner unless tagged **[Assumption]**.

## 1. What it is
Sangeet is an offline-first music player for iPhone. It plays audio files the user has copied into the app's own storage. The layout is inspired by Samsung Music (tabbed library, mini-player, full-screen player). There are no ads, no accounts, no cloud and no internet access.

## 2. Problem and opportunity
- Android users get Samsung Music preinstalled, and it plays local files well. iPhone users who own local music files have no equivalent default.
- iOS does not let apps scan the whole device for audio files. The user must put files into the app, so the app has to make that easy to understand.
- Existing iOS alternatives (Doppler, Marvis Pro, Vox, Evermusic, VLC) exist. **[Not yet researched]** We have not checked how good they are, what they cost, or what their users complain about. A competitor check is recommended before launch.

## 3. Target user
**[Assumption]** People who own downloaded or ripped music files (MP3, M4A, FLAC) and want a simple, private, offline player on iPhone, with no subscription and no tracking.

## 4. Product principles
1. Offline first. The app never needs the internet and never asks for it.
2. Private by design. No ads, no analytics SDKs, no accounts, no data collected.
3. Familiar layout. Borrow the structure of Samsung Music. Do not use Samsung names, logos, icons or other assets.
4. Simple. Fewer features done well beat many half-working ones.

## 5. Scope for v1
**In scope**
- iOS only. Minimum device iPhone 12.
- Bare React Native CLI with TypeScript. No Expo.
- Library from the app's own `Documents` folder (visible in the Files app under *On My iPhone → Sangeet*).
- Formats: MP3, M4A, FLAC.
- Library views, playlists (unlimited), favourites, recently played, shuffle, speed adjustment, background playback, lock-screen controls and session restore.
- Portrait and landscape on iPhone. iPad is not targeted.
- An empty-state screen that explains how to add music.

**Out of scope for v1**
- Android (later phase).
- Cloud sync, streaming, accounts, ads, internet features.
- Reading the Apple Music or iTunes library.
- Formats that iOS cannot play natively (OGG, WMA, Opus).
- Equalizer (presets, bass mode, reset): **moved to v2**. See epic E9. In v1 the audio layer must not make it hard to add later.
- Pricing and App Store release plan (decided later).

## 6. Success measures for v1
**[Assumption]** These are proposed, not agreed:
- A user can copy 100 MP3s into the app folder and play them within 2 minutes of first opening the app, with no help.
- Music keeps playing with the screen locked and when the user switches apps.
- Playlists, favourites and recent plays survive app restarts and app updates.

## 7. Open questions
- Pricing model (free, paid, or free with a one-time unlock). Decide before App Store release.
- Does Sangeet have a clear reason to exist next to Doppler, Marvis and Vox? Needs a competitor check.
- Equalizer: decided, it is planned for v2 (presets, bass mode, reset). Samsung's other sound effects (Dolby Atmos, adaptive sound) are not planned yet.

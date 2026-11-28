# Music Room

Fourteen playable instruments in one app: piano, xylophone, glockenspiel, kalimba, steel pan, ocarina, violin, trumpet, trombone, tuba, theremin, Ao Tone (a singing origami penguin), drums and guitar. It also has a Song Mode with 20 public-domain songs and a multitrack recorder that saves to the device. English and Japanese.

**Play it in your browser: https://k-ohki.github.io/MusicRoom/**. It works offline after the first visit and can be added to the Home Screen.

One codebase, three ways to ship it:

| Target | How | Where |
|---|---|---|
| Web | Static files on GitHub Pages | `web/` (+ `site/` for support and privacy pages) |
| iPhone / iPad | [Capacitor 7](https://capacitorjs.com) wrapper | `ios/` |
| Windows | [Tauri 2](https://tauri.app) wrapper, installers on GitHub Releases | `windows/src-tauri/` |

Every sound is synthesized with the Web Audio API, so there are no audio files, no network calls and no accounts.

## Project layout

```
web/                      The app (plain HTML, CSS and ES modules, no build step)
  index.html
  css/style.css
  js/app.js               Tabs, Song Mode, multitrack recorder, keyboard, language
  js/instruments.js       Touch handling and layout for every instrument
  js/art.js               Vector illustrations (guitar, violin, ocarina, drums, theremin, Ao Tone)
  js/audio.js             Low-latency synth engine
  js/songs.js             Song Mode library (public-domain melodies with rhythm)
  js/storage.js           Saved recordings in IndexedDB
  js/i18n.js              English / Japanese text and note names
  sw.js, manifest.webmanifest, icons/   Offline support and install icons (web only)
site/                     Extra pages published next to the app: support/, privacy/
ios/                      Xcode project (Capacitor, Swift Package Manager)
windows/src-tauri/        Tauri project (window, installer, icons)
store/                    App Store icon, screenshots and listing text (metadata.md)
docs/                     Step-by-step guides in Japanese (App Store, Windows release)
.github/workflows/        pages.yml (deploy web), release-windows.yml (build installers)
```

## Run locally

```bash
npm run serve            # http://localhost:8080
```

ES modules need an HTTP server; opening `web/index.html` from disk won't work.

## Publish the web version (GitHub Pages)

1. One-time setup: **Settings › Pages › Build and deployment › Source: GitHub Actions**.
2. Push to `main`. The `Deploy to GitHub Pages` workflow publishes `web/` with `site/` at
   `https://k-ohki.github.io/MusicRoom/` (support page at `/support/`, privacy policy at `/privacy/`).

Each deploy stamps the offline cache with the commit, so returning visitors get the new version.

## iOS (App Store)

Requirements: a Mac with Xcode 16 or newer, Node 20 or newer, and an Apple Developer Program membership.

```bash
npm install
npm run ios:sync         # copies web/ into the app and resolves Swift packages
npm run ios:open         # opens Xcode
```

In Xcode, set your Team and change the bundle ID `com.example.musicroom` (also in `capacitor.config.json`). Then choose Product › Archive and upload. The audio session plays with the silent switch on and asks for a 5 ms buffer (`ios/App/App/AppDelegate.swift`). Listing text, screenshots and review notes are in `store/metadata.md`; the full walkthrough is `docs/appstore-submission.ja.md`.

## Windows (GitHub Releases)

```bash
npm install
npm run win:dev          # run the app
npm run win:build        # installers in windows/src-tauri/target/release/bundle/
```

To publish, push a version tag. GitHub Actions builds the `.exe` and `.msi` installers and creates a draft release:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

The guide is in `docs/windows-release.ja.md`. The installers are unsigned, so Windows SmartScreen asks users to choose "More info › Run anyway".

## Before the first release

- Replace `you@example.com` in `site/support/index.html` and `site/privacy/index.html`.
- Replace the bundle ID `com.example.musicroom` (in `capacitor.config.json`, Xcode and `windows/src-tauri/tauri.conf.json`) and `Your Name` (`LICENSE`, `windows/src-tauri/Cargo.toml`, `tauri.conf.json`, `store/metadata.md`).
- Keep the version in step across `package.json`, `windows/src-tauri/tauri.conf.json`, `windows/src-tauri/Cargo.toml` and Xcode.

## Data and privacy

Settings and recordings stay on the device: localStorage for settings, IndexedDB for recordings. Nothing is collected or sent anywhere. See `site/privacy/index.html`.

## License

MIT

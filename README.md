# Sector Sprint 3D

A free-roaming third-person 3D prototype set around Sukhna Lake and nearby
Chandigarh sectors.

The game uses a simplified offline derivative of OpenStreetMap road data,
procedural 3D buildings and vegetation, a playable character, roaming
pedestrians, collectible coins, a Sukhna Lake promenade and an in-game minimap.

## Play on the web

Install dependencies and create the browser bundle:

```sh
pnpm install
pnpm build:web
python -m http.server 8080
```

Open `http://localhost:8080/docs/`.

## Controls

- W or Up Arrow: walk forward
- S or Down Arrow: walk backward
- A/D or Left/Right Arrow: turn
- Shift: run
- Mouse or touch drag: look around
- Mobile: hold the on-screen movement controls

## Android

Open `android` in Android Studio and press **Run**, or install the debug APK from:

`android/app/build/outputs/apk/debug/app-debug.apk`

The Android app packages the 3D engine and map locally and works offline.

## iOS

On a Mac with a compatible Xcode version:

```sh
pnpm install
pnpm sync:ios
pnpm open:ios
```

Select an iPhone simulator or device and press **Run**.

## Shared build workflow

The editable 3D source is `src/game-3d.js`. Run:

```sh
pnpm sync:stores
pnpm check:sync
```

This bundles the Three.js game into `docs/game.js`, copies the same web assets
into the iOS project, and verifies the shared files. Android packages `docs`
directly.

## Map data

The simplified map database in `docs/data/chandigarh-map.json` is derived from
OpenStreetMap. Map data © OpenStreetMap contributors and is available under the
Open Database License (ODbL) 1.0. See `docs/data/README.md`.

## Current prototype scope

- Third-person walking and running
- Sukhna Lake promenade, water, railings, benches and lamps
- Real road geometry around Sukhna Lake and Sectors 1, 3, 4, 5 and 8
- Procedural sector buildings and trees
- Animated NPC pedestrians
- 3D collectible coins
- Location HUD and local minimap
- Offline web, Android and iOS assets

## License

Source code: MIT. Map data remains subject to ODbL 1.0.

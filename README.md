# Sector Sprint

An original, mobile-friendly browser endless runner set in a colourful,
fictional Chandigarh-inspired city.

Run through changing sectors, collect coins, switch between three lanes, and
jump over police nakas while a comic police character gives chase.

## Play on the web

No installation or build step is required. Open `docs/index.html` in a browser,
or serve the repository with any static web server:

```sh
python -m http.server 8080
```

Then open `http://localhost:8080/docs/`.

## Run as an Android app

Open the `android` folder in Android Studio and press **Run**. The native app
packages the same files from `docs`, works offline, and is locked to landscape.
See [`android/README.md`](android/README.md) for APK instructions.

## Run as an iOS app

The `ios` folder is a Capacitor iOS project powered by the same game files in
`docs`. On a Mac with Xcode 26 or newer:

```sh
pnpm install
pnpm sync:ios
pnpm open:ios
```

Choose an iPhone simulator or connected device in Xcode and press **Run**.

## Cross-platform update rule

All gameplay, interface, and art changes belong in `docs`. Android packages that
folder directly. After every change, run:

```sh
pnpm sync:stores
pnpm check:sync
```

This copies the same version into the Xcode project and verifies that the web,
Android, and iOS game assets are aligned.

## Controls

- Left/Right arrows or A/D: switch lanes
- Up arrow, W, or Space: jump
- Mobile: swipe or use the on-screen controls

## Features in version 0.1

- Responsive HTML5 Canvas gameplay
- Keyboard, swipe, and touch controls
- Increasing speed and difficulty
- Police chase and jumpable naka barricades
- Five changing Chandigarh-inspired areas
- Coins, distance, and persistent best score
- Generated sound effects with mute control
- No external packages or copyrighted game assets

## Deployment

The `docs` directory is a static site and can be hosted on GitHub Pages, Cloudflare
Pages, Netlify, Vercel, or any normal web server.

## License

MIT

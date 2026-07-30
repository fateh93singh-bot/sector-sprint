# Sector Sprint for iOS

This Capacitor project packages the same game from the repository's `docs`
directory. It uses bundle ID `com.fateh.sectorsprint`, supports iOS 15 and
newer, and is locked to landscape orientation.

## Keep iOS synchronized

After changing gameplay, interface, audio, or art in `docs`, run this from the
repository root:

```sh
pnpm install
pnpm sync:ios
```

The sync command copies the current `docs` build into the Xcode project and
updates native Capacitor dependencies.

## Run on a Mac

Capacitor 8 requires Xcode 26 or newer:

```sh
pnpm open:ios
```

In Xcode:

1. Choose the **App** target.
2. Open **Signing & Capabilities** and select your Apple development team.
3. Select an iPhone simulator or connected iPhone.
4. Press **Run**.

## Prepare for App Store Connect

Before the first submission:

1. Replace the generated app icon and splash assets with final Sector Sprint
   artwork.
2. Confirm the version and increment the build number.
3. Test gameplay, audio, touch controls, rotation, and resume behavior on a
   real iPhone.
4. Create the app record in App Store Connect.
5. In Xcode, choose **Product > Archive**, validate the archive, and distribute
   it to App Store Connect.

An active Apple Developer Program membership is required for App Store
distribution.

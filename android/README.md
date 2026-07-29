# Sector Sprint for Android

This folder is a native Android application that packages the same game used by
the web release. It runs locally inside an Android WebView and does not require
an internet connection.

## Open and run

1. Open the `android` folder in Android Studio.
2. Allow Android Studio to sync the Gradle project.
3. Select an emulator or connected Android phone.
4. Press **Run**.

The app is locked to landscape orientation. The package ID is
`com.fateh.sectorsprint`, and the first release is version `0.1.0`.

## Make a release APK

In Android Studio, choose **Build → Generate Signed Bundle / APK**, select APK,
and create or select a signing key. Keep the signing key backed up; future
updates on Google Play must use the same key.

## Shared game files

The Android build reads its assets directly from the repository's `docs`
directory. Changes to the browser game are therefore included automatically in
the next Android build.

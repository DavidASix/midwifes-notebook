# Mobile release checklist

## Shared

- [x] Configure portrait orientation on Android and iOS phones.
- [x] Configure the Expo app name, URL scheme, and EAS production build profile.
- [x] Add the app icon and light and dark splash screens.
- [x] Add the support and privacy pages and link to both from Settings.
- [x] Make each website download button configurable with its store URL.
- [x] Prepare [store listing copy and a screenshot plan with fictional records](../../documentation/MOBILE/STORE_LISTING.md).
- [ ] Set up EAS Build to run Android and iOS builds on every push to `main`.

## Android

- [x] Set the Android application ID to `com.midwifesnotebook`.
- [ ] Export a 512 × 512 Google Play listing icon.
- [ ] Create a 1024 × 500 Google Play feature graphic.
- [ ] Build the signed production Android App Bundle and verify it targets API 36 or higher.
- [ ] Verify 16 KB page-size support for the bundle’s native libraries, including SQLCipher.
- [ ] Capture the planned Clients, Notes, Calendar, and Tools screenshots on Android.

## iOS

- [x] Set the iOS bundle identifier to `com.midwifesnotebook`.
- [x] Target iPhone in the Expo config.
- [ ] Build the signed release with Xcode 26 or later and the iOS 26 SDK or later.
- [ ] Capture the planned screenshots on a 6.5″ or 6.9″ iPhone.

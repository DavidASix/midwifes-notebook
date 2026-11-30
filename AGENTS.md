# Working in this repository

Read the guide for the area you are changing. Update it when the documented behavior or convention changes.

- [Coding conventions](documentation/CONVENTIONS.md) for naming, components, validation and tests.
- [Architecture](documentation/TECHSPEC.md) for workspace boundaries, builds and dependencies.
- [Mobile product](documentation/MOBILE_APP.md) for screens and user interactions. Consult the [roadmap](documentation/MOBILE_ROADMAP.md) for planned work.
- [Data model](documentation/SCHEMA.md) for persistence and derived client summaries. See [locking](documentation/MOBILE/LOCKING.md) for database key handling.
- [Mobile styles](documentation/STYLES.md) for visual patterns and [bottom sheets](documentation/BOTTOM_SHEETS.md) for presentation and dismissal.

## Mobile UI changes

When an ADB device is already connected, take and review screenshots as you work. Skip screenshots when no device is connected. For PRs with many visual changes, save descriptive screenshots in `../screenshots` and include a filename/details table in the PR description for the user to attach them. Treat [mockups](documentation/mockups/) as reference unless creating new design artifacts.

## Mobile gotchas

- Install `expo-dev-client` with `npx expo install expo-dev-client` so its native version matches the Expo SDK.
- Keep the root `app/index.tsx` redirect so navigation to `/` resolves.
- Check Drizzle compatibility when upgrading op-sqlite. The project selected 16.2.2 after a newer release broke the adapter.

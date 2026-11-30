# Mobile roadmap

See the [product specification](MOBILE_APP.md) for screen behavior. The current Tools, Calendar and Statistics tabs are placeholders.

## Feature work and open decisions

- Build the LMP/GA/EDD calculator. Define clearing, invalid inputs and post-term behavior, and test calendar arithmetic across daylight-saving changes.
- Build the continuous calendar and day-detail sheet. Support multiple events per day and refresh after record edits.
- Choose statistics and define the denominator and missing-data treatment for each rate.
- Persist theme choice. Decide on system appearance, accessible accent choices, and how optional mailing-list enrollment works offline. Allow onboarding review without resetting security preferences.
- Decide whether to offer archive restoration, guided delivery entry or a reminder for baby details. Multiple births require a change to the one-baby-per-pregnancy model.

## Before release

- Make development resets and seeding opt-in. Verify upgrades of existing encrypted device databases, particularly the conversion from babies to pregnancies.
- Decide when backgrounding should re-engage app lock. Verify protected content stays hidden, test device authentication and fallback on iOS and Android, and exercise cancellation, device-security changes and database initialization failures.
- Verify that changing lock preference preserves access to existing data and manual lock clears sensitive state.
- Check phone-only portrait behavior, native appearance, app identifiers and release assets. Exercise accessibility, large and empty datasets, keyboards, sheets and safe areas on-device.

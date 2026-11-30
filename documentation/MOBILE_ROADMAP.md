# Mobile App Roadmap

## Purpose

This document tracks the remaining work required to take the mobile app from its current client-list and client-creation
foundation to the product described in [`MOBILE_APP.md`](MOBILE_APP.md). It is organized around dependencies rather than
screen order so that database and navigation work is completed before features that consume it.

This is a planning document. Detailed product behavior remains defined by the mobile app, schema, style, and bottom-sheet
specifications.

## Current Foundation

The following major pieces are already present:

- First-launch onboarding with welcome, feature, and lock-selection steps
- Encrypted local database initialization and migration support
- Optional app lock and manual lock action
- Four-tab application shell: Tools, Clients, Calendar, and Statistics
- Client list with status views, search, sorting, section headers, and load-error handling
- Add-client bottom-sheet flow with validation, guarded dismissal, and database persistence
- Client detail bottom sheet with the Client, Pregnancies, and Notes tab structure
- Complete client create/edit lifecycle with care-status changes, guarded dirty forms, soft archival, focus refresh, and
  app-wide mutation feedback
- Shared theming, typography, form controls, toast presentation, and bottom-sheet infrastructure

## Remaining Work

### 1. Data Model and Persistence Foundation

- Pregnancy schema, relations, runtime validation, and migration file are present; device migration verification remains pending.
- Add the Drizzle `notes` table schema, relations, runtime validation, and migration.
- Add the Drizzle `settings` table schema, runtime validation, and migration.
- Add shared repositories or query helpers where they prevent screens from repeating filtering, validation, and error
  handling.
- Filter soft-deleted clients, pregnancies, and notes from normal reads.
- Define and implement archive or delete operations that populate `deleted_at` instead of removing records permanently.
- Keep `updated_at` current whenever an existing record is changed.
- Ensure all database results are runtime-validated before entering application state.
- Decide whether foreign-key deletion behavior should restrict, cascade, or preserve children when a client is archived.
- Add migrations carefully so existing encrypted databases upgrade without losing data.

### 2. Complete the Client Lifecycle — Complete

The dedicated edit route reuses the client form, guards unsaved navigation, updates timestamps, and refreshes through the
existing focus lifecycle. Client Detail manages confirmed out-of-care and immediate return-to-care changes. Client
archival is a confirmed soft delete that preserves related local records. All lifecycle mutations retain input/state on
failure and provide app-wide feedback.

### 3. Birth and Delivery Workflow

Pregnancy forms now store estimated/actual delivery dates, delivery method, and tear degree. Client summaries derive
status and G/P from non-archived pregnancy records; these fields are no longer edited on clients.

- A guided delivery flow and optional configurable reminder to enter baby details remain future work.
- Twins and other multiple births are not currently supported; future support would require revisiting the pregnancy model.

### 4. Pregnancies — Existing Record Flows Adapted

The former baby list/create/edit/archive flows now operate on pregnancies, including optional details for one baby per
pregnancy. The client-scoped list, name search, validation, loading/error states, and focus refresh use the new schema.
No additional workflow or prompt is included in this schema adaptation.

- Connect future Calendar and Statistics screens to pregnancy records.
- Verify the retained migration against existing device databases before relying on upgrades.

### 5. Notes — UI Complete, Migration Pending

The Client Detail tab now lists client-scoped notes newest-first with loading, empty, malformed-data, and database-error
states. Full-screen create and edit forms require content, preserve drafts after failures, guard unsaved navigation, and
support confirmed soft deletion. The feature becomes operational on devices once the notes migration is generated and
applied.

### 6. Clinical Tools

- Replace the Tools placeholder with the scrollable tool list.
- Add the LMP / GA / EDD calculator as a route-backed bottom sheet.
- Calculate all three values from any one valid input.
- Display gestational age as weeks and days.
- Define behavior for future dates, post-term values, impossible input, and clearing or changing the source input.
- Keep date calculations calendar-safe across time zones and daylight-saving transitions.
- Structure tools so additional calculators can be added without coupling them to the Tools screen.

### 7. Calendar

- Replace the Calendar placeholder with a vertically continuous calendar that initially opens at today.
- Show indicators for prenatal estimated delivery dates and postpartum delivery dates.
- Exclude archived records and apply the same status rules used by the client list.
- Add a date-detail modal listing every event on the selected day.
- Link each event to the corresponding Client Detail bottom sheet.
- Handle dates containing multiple events and months with large client volumes.
- Refresh calendar data after client or delivery changes.
- Provide loading, empty, malformed-data, and database-error states.

### 8. Statistics

- Finalize the exact statistics set; the product specification currently lists examples rather than a committed set.
- Replace the Statistics placeholder with read-only aggregate cards or sections.
- Candidate metrics from the specification are:
  - Total clients seen
  - Total babies delivered
  - Most recent delivery
  - Oldest child on record
  - Delivery-method breakdown
  - Feeding-type breakdown
  - GBS-positive rate
- Define denominator and missing-data behavior for every rate or breakdown.
- Exclude soft-deleted records consistently.
- Refresh aggregates when the screen regains focus or underlying records change.
- Provide useful empty states for a new practice with little or no data.

### 9. Settings

- Retain and harden the existing app-lock toggle and manual Lock action.
- Persist the Light/Dark theme choice across launches rather than storing it only in React state.
- Decide whether Theme should support System in addition to explicit Light and Dark choices.
- Add the primary accent-color picker and persist the selected color.
- Ensure the selected accent remains accessible in both light and dark themes.
- Add the mailing-list email field, validation, persistence, and submission behavior.
- Define how mailing-list submission works while preserving the app's offline-first behavior and communicating network
  failures.
- Add a control to re-view onboarding without accidentally resetting security preferences or treating the user as a new
  installation.
- Add success and error feedback for every saved setting.

### 10. App Lock and Sensitive-Data Handling

- Observe application foreground/background transitions with `AppState`.
- Re-engage the lock after the app has been backgrounded when secure mode is enabled.
- Ensure protected application content is never briefly visible before authentication completes.
- Verify biometric authentication and device PIN/passcode fallback behavior on both platforms.
- Add user-facing recovery guidance when authentication is cancelled, unavailable, or invalidated by a device-security
  change.
- Handle SecureStore and encrypted-database initialization failures without leaving the app on a blank screen.
- Verify that changing lock preference safely rewrites key-access settings without replacing or losing the database key.
- Confirm manual locking clears all sensitive in-memory state and open database access.

### 11. Cross-Feature Consistency

- Use one source of truth for derived client status across Clients, Client Detail, Calendar, and Statistics.
- Use shared calendar-date parsing and formatting to avoid UTC and daylight-saving errors.
- Ensure screens reload after returning from create or edit routes.
- Ensure route parameters are validated before database access.
- Apply consistent loading, empty, not-found, malformed-data, and retry states.
- Apply app-wide toast feedback consistently to create, update, archive, and settings operations.
- Review bottom-sheet ownership and guarded dismissal against [`BOTTOM_SHEETS.md`](BOTTOM_SHEETS.md).
- Confirm all interactive controls have labels, roles, state announcements, sensible focus order, and adequate touch
  targets.

### 12. Production Readiness and Cleanup

- Remove the development behavior that deletes and reseeds the database on every reload.
- Ensure seed data can only be enabled deliberately in a development environment.
- Set iOS tablet support to false to match the phone-only specification.
- Align native appearance configuration with the implemented Light/Dark theme support.
- Review the application name, slug, bundle/package identifiers, icons, splash screen, and versioning for release.
- Verify portrait locking on both platforms.
- Remove stale TODOs, placeholder screens, temporary copy, and debug-only logging.
- Reconcile documentation with final route paths, schemas, settings behavior, and dependencies.
- Confirm generated migration manifests contain every migration and are included in production bundles.
- Test upgrades from an older database, not only fresh installations.
- Exercise the app with empty, small, and large datasets.
- Complete focused unit and integration coverage for database validation, date calculations, derived status, forms, and
  feature queries.
- Perform Android and iOS device QA for bottom sheets, keyboards, safe areas, theme changes, authentication, and app
  lifecycle transitions.

## Proposed Roadmap

### Phase 1: Stabilize the Foundation

Complete before building more data-driven screens:

1. Add pregnancies, notes, and settings schemas, migrations, and runtime validators.
2. Add consistent soft-delete filtering and `updated_at` maintenance.
3. Remove unconditional development database deletion or place it behind an explicit opt-in.
4. Add reusable query and date helpers needed by several later features.

**Outcome:** Existing databases can evolve safely, and every remaining feature has a stable persistence layer.

### Phase 2: Complete Client and Birth Workflows

1. Implement client editing using the shared form.
2. Add active/in-care status management.
3. Implement the delivery workflow and postpartum transition.
4. Consider a guided flow for baby details within the pregnancy record.

**Outcome:** A client's record can move through the complete prenatal-to-postpartum lifecycle.

### Phase 3: Finish Client-Scoped Records

1. Verify the adapted pregnancy list, create, edit, and archive flows against migrated data.
2. Generate the notes migration and verify the completed list, create, edit, and archive flows against it.
3. Verify baby-name search through pregnancy records.
4. Verify refresh and error behavior across Client Detail tabs.

**Outcome:** Client Detail is fully functional and no longer contains placeholders.

### Phase 4: Add Daily-Use Clinical Features

1. Build the LMP / GA / EDD calculator and Tools list.
2. Build the continuous Calendar and date-detail modal.
3. Connect calendar events to Client Detail.

**Outcome:** The primary clinical reference and scheduling workflows are usable.

### Phase 5: Practice Overview and Personalization

1. Finalize metric definitions and implement Statistics.
2. Persist theme choice and add accent-color selection.
3. Add mailing-list and onboarding-review settings.
4. Finish settings validation and feedback.

**Outcome:** The overview and customization portions of the product specification are complete.

### Phase 6: Security, Reliability, and Release

1. Finish background/foreground locking and authentication recovery behavior.
2. Audit sensitive-data handling and database upgrade paths.
3. Align Expo platform and appearance configuration with the product specification.
4. Complete accessibility, performance, test coverage, and device QA.
5. Remove placeholders, development behavior, stale TODOs, and debug output.
6. Update all product and technical documentation to reflect the released behavior.

**Outcome:** The app is safe to test with durable user data and ready for release-candidate evaluation.

## Recommended Implementation Order Within Features

For each feature, use the following order:

1. Confirm product behavior and edge cases.
2. Add or update schema and migration work.
3. Extract and test validation, calculation, and query logic.
4. Add the route and reusable screen content.
5. Connect persistence, refresh behavior, and failure handling.
6. Verify accessibility and visual behavior on connected Android and iOS devices when available.
7. Update the relevant documentation.

## Open Product Decisions

These decisions should be resolved before their associated phase begins:

- Whether client, pregnancy, and note archival is directly user-facing and whether restoration is supported.
- Whether to add a guided delivery flow or reminder alongside the existing pregnancy form.
- The precise Statistics metrics and the denominator rules for rates.
- Whether Theme includes a System option.
- Which accent colors are supported and how custom colors are accessibility-checked.
- How mailing-list enrollment works in an otherwise local, offline-first app.
- How long the app may remain backgrounded before secure mode requires authentication again, or whether every background
  transition locks immediately.

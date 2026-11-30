# Mobile App Specification

## Overview

A mobile app for midwives and doulas to manage client records, track pregnancies, and access clinical tools. All data is stored locally on-device (SQLite). No account or internet connection is required to use the app.

### Supported Platforms

The app is released for Android and iOS phones only. Tablet form factors and web builds are not supported. The app is
locked to portrait orientation, with device rotation disabled.

---

## First Launch & Onboarding

On first launch the user is taken through a horizontally paged onboarding flow:

1. **Welcome** — brief introduction to the app
2. **Feature highlights** — a list of three key benefits covering client records, clinical tools, and practice overview
3. **App lock setup** — user selects biometric/PIN protection or no lock before completing onboarding

The user can swipe horizontally between screens or use each screen's Continue button. Pagination dots show the current
position. Each screen is an independent component under `src/components/onboarding/`; their order is controlled by the
`steps` registry in `app/onboarding.tsx`, which is the single place to add, remove, or reorder onboarding screens. The
lock-selection component owns its selection state and secure-key setup, then calls `onContinue` after setup succeeds.

After onboarding completes, the user lands on the **Clients** screen. On all subsequent launches (after any lock screen, if enabled), the Clients screen is the landing screen.

---

## App Lock

When enabled in Settings, the app requires the user to authenticate via their device's configured method (Face ID, Touch ID, fingerprint, or PIN/passcode) before accessing content.

- The full app UI is hidden behind a lock screen until auth succeeds
- When no app lock is enabled, the lock route initializes the database without an authentication prompt and immediately continues to the app

---

## AsyncStorage

All AsyncStorage keys are declared in `apps/mobile/src/lib/async-storage.ts`. Values with a fixed set of options are
declared as enums in the same file, such as `LockType` and `OnboardingStatus`. Callers import the appropriate key and
value enum, then call AsyncStorage directly; the utility does not wrap AsyncStorage reads or writes.

When adding a persisted AsyncStorage value, add its key to `AsyncStorageKey`, colocate an enum when the allowed values
are finite, and use those exports instead of repeating raw strings at call sites.

---

## Routing Architecture

The app uses Expo Router with a file-based route tree rooted at `app/_layout.tsx`.

### Lock gate

`LockProvider` wraps the entire tree. When `isLocked` is true, `RootLayoutContent` renders `LockScreen` directly — the Stack never mounts. There is no route to navigate away from; the lock screen is a React render gate, not a route. Any screen can trigger it by calling `lock()` from `useLock()`.

### Root Stack (`app/_layout.tsx`)

Once unlocked, a single `Stack` navigator is mounted. The starting screen is determined by `getInitialRouteName()` in `_layout.tsx`. Both `onboarding` and `(tabs)` have `headerShown: false`. All other screens in the stack inherit a default header with a custom back arrow.

### Tabs group (`app/(tabs)/`)

A `Tabs` navigator with four tabs: Tools, Clients, Calendar, Statistics. Each tab screen can export a `HeaderRightButton` component, which the tabs layout injects into that screen's header.

**Do not add new screens inside the `(tabs)/` group.** Any screen that needs to be navigated to — including detail views, edit forms, and settings — should be added to the root stack instead. Tabs are reserved for the four top-level sections only.

### Root stack screens

Screens at the root stack level (outside tabs) are pushed over the tab bar:

| Route                          | Description                                         |
| ------------------------------ | --------------------------------------------------- |
| `onboarding`                   | First-launch onboarding flow                        |
| `(tabs)`                       | The tab navigator (treated as a single stack entry) |
| `clients/[id]`                 | Client detail                                       |
| `clients/[id]/edit`            | Full-screen client edit form                        |
| `clients/[id]/notes/new`       | Full-screen note creation form                      |
| `clients/[id]/notes/[noteId]`  | Full-screen note editing form                       |
| `clients/[id]/pregnancies/new`      | Full-screen pregnancy-record creation form               |
| `clients/[id]/pregnancies/[pregnancyId]` | Full-screen pregnancy-record viewing and editing form    |
| `clients/new`                  | Add client form                                     |
| `settings`                     | Settings screen                                     |

---

## Navigation Structure

### Bottom Tab Bar

| Tab        | Icon      | Description                       |
| ---------- | --------- | --------------------------------- |
| Tools      | Toolbox   | List of clinical calculators      |
| Clients    | Person    | Client list (default landing tab) |
| Calendar   | Calendar  | EDD and delivery date calendar    |
| Statistics | Bar chart | Aggregated client stats           |

Settings are **not** in the tab bar. A gear icon is shown only on the Statistics screen, providing access to the Settings page.

### Navigation Patterns

| Pattern                          | Usage                                                                 |
| -------------------------------- | --------------------------------------------------------------------- |
| Bottom tab bar                   | Top-level navigation between the four main screens                    |
| Stack push                       | Edit screens pushed on top of modals; Settings pushed from Statistics |
| Bottom sheet modal (full-screen) | Client detail view, tool views, calendar day detail                   |

---

## Screens

---

### Clients Screen

A scrollable contact-style list of all clients. Clients are always sorted by last name. Views with 10 or more visible
clients group them beneath small alphabetical section headers matching the first letter of each last name; smaller views
omit the headers while retaining alphabetical order.

Client rows are runtime-validated before display. A database or validation failure replaces the list with an in-place
error state and Retry action rather than rendering malformed records.

Client rows show available pregnancy and clinical details. Derived G/P counts always provide a supporting information
line, including G0P0 when no non-archived pregnancy records exist.

**Client views** at the top of the screen are presented as horizontally scrollable tabs:

- All Clients
- Prenatal
- Postpartum
- Out of Care

Each tab represents a full-width list page. Users can swipe horizontally between pages or tap a tab to scroll directly
to that view; each page keeps its own independent vertical client-list scroll.

**Search** — search icon in the header opens an inline search bar. The single field searches client, partner, and active
pregnancy-record names. Client and pregnancy rows are loaded and runtime-validated together, so a failed or malformed related-data
query produces the same recoverable client-list error rather than incomplete search results.

**Add client** — person+ icon in the header navigates to the Add Client form (pushed as a stack screen).

#### Client List Row

Each row displays:

- **Name** — `Last, First` format; last name in heavier serif weight, given name in regular serif weight (Newsreader)
- **Date line** — `EDD: YYYY-MM-DD` if prenatal; `DD: YYYY-MM-DD` if postpartum. If postpartum, also show **days postpartum** (e.g. `· 4 days postpartum`)
- **GBS status icon** — shield icon; filled/accented if GBS+, outline/muted if GBS−
- **G/P notation** — e.g. `G2P1`
- **Blood type** — e.g. `A+`
- **Status badge** — pill-shaped, uppercase: `PRENATAL`, `POSTPARTUM`, or `OUT OF CARE`
- **Chevron** — right-rail affordance indicating drilldown

Status and date summaries use the latest non-archived pregnancy (see [`SCHEMA.md`](SCHEMA.md) for ordering).
G/P is read-only: G counts non-archived pregnancies, and P counts those with an actual delivery date or live-birth/stillbirth
outcome. With no records the display is G0P0. Client and pregnancy query results are validated before rendering.

Status is derived at query time (not stored); `actual_delivery_date` below belongs to the selected pregnancy:

| Condition                                              | Status      |
| ------------------------------------------------------ | ----------- |
| `is_active = 0`                                        | Out of Care |
| `is_active = 1` AND `actual_delivery_date IS NULL`     | Prenatal    |
| `is_active = 1` AND `actual_delivery_date IS NOT NULL` | Postpartum  |

---

### Client Detail (Bottom Sheet Modal)

Tapping a client row opens a 93%-height bottom sheet modal with a drag handle. The background content (client list) is
visible but dimmed behind it. Invalid, missing, and failed client loads are handled in the sheet, and database failures
can be retried without dismissing it. Invalid or missing client links provide a direct action back to the client list.
The selected client is reloaded whenever the route regains focus.

**Header:** Close action, client full name, and `EDIT` on the right. `EDIT` pushes the dedicated full-screen edit route.

**Three tabs:**

#### Tab 1 — Client

Grouped sections with labeled field pairs in a two-column grid. Should include all client details from the `clients` table, and some derived fields yet to come. Here are the sections in the scrollable area:

**Identity**

**Clinical Stats**

**Partner Details**

**Status**

- Active toggle (active = in care; inactive = Out of Care)

Moving an active client out of care requires confirmation; returning a client to care is immediate. The switch is
disabled while saving, reflects the newly derived status after success, and retains its stored value after failure.

#### Tab 2 — Pregnancies

A newest-first list of the client's non-archived pregnancy records. One row represents one pregnancy and at most one baby;
twins/multiple births are not supported yet. Existing create/view/edit/delete flows use
`/clients/[id]/pregnancies/new` and `/clients/[id]/pregnancies/[pregnancyId]`. Records may describe a live birth, miscarriage, stillbirth, or
an outcome that has not been specified. Copy remains neutral: an unnamed row is titled **Pregnancy record**, dates are labelled
**Birth date**, **Loss date**, or **Event date** according to outcome, and unspecified outcomes display **Not specified**.
The pregnancy form also edits estimated/actual delivery dates, delivery method, and tear degree.
Age in calendar days is shown only for live-birth records with an event date.

Each row always shows its creation time and outcome, then omits any absent optional details. Available details include the
estimated and actual delivery dates, appropriately labelled event date, live-birth age, sex, weight in grams, gestational weeks/days, blood
type, feeding type, and a short multi-line risk-factor preview. Tapping a row opens the full-screen combined view/edit
form. **Add pregnancy** opens the full-screen create form. The tab loads lazily the first time it is selected and reuses that
data when swiping between detail tabs. A successful pregnancy create, edit, or deletion marks the records stale so they refresh
when returning to Client Detail. Queries interrupted by leaving the page restart when the Pregnancies tab becomes active and
focused again. The selected tab remains in place. Loading, empty, malformed-data, and database-failure
states are handled in place, with Retry available after failures.

All pregnancy-record fields are optional, so a blank record can be saved and identified by its creation time. The create/edit
form groups pregnancy/delivery, baby, birth, and optional clinical details. Event dates and actual delivery dates cannot be in the future. Gestational age is
entered as non-negative whole weeks plus 0–6 days and stored as total days. Weight is stored as rounded whole grams. A
non-persisted Grams/lb-oz toggle starts on Grams each time the form opens; switching units preserves the canonical weight,
and pounds/ounces entry accepts non-negative pounds with ounces below 16. Converted display ounces use one decimal place
and carry 16.0 ounces into the next pound. Clearing both imperial fields removes the weight; an explicitly entered zero remains zero.
An ounces entry ending in a decimal point (for example, `7.`) saves its whole-number value while remaining editable.
Invalid weights block saving, with the validation error shown beside the grams or pounds input according to the selected unit.

Creation first confirms that the owning client still exists and is not archived. Editing, updating, and deletion scope
every query by both client and pregnancy IDs and exclude archived rows. Cancel, header back, Android back, and navigation
gestures protect dirty forms; mutations are locked against duplicate submissions. Failures retain entered values, while
successful saves show a toast and return to the still-selected Pregnancies tab. Delete is a confirmed soft deletion with no
restore or permanent-delete interface.

#### Tab 3 — Notes

A general-purpose scratchpad for the client. Notes are stored as individual entries with an optional title and required
content in the `notes` table.

The tab shows notes newest-first by creation time. Each row includes its title when present, creation timestamp, and up to
eight lines of content so most notes can be read without opening them. Tapping a note opens a full-screen form for
viewing/editing. A **New Note** button opens the same full-screen form for a new entry. Returning from either form
preserves the selected Notes tab. Both forms preserve drafts after failures and protect unsaved changes when leaving.
Existing notes can be soft-deleted after confirmation.

---

### Client Edit Screen

Pushed as a stack screen on top of the Client Detail modal when `EDIT` is tapped.

- Full scrollable form with open sections for identity/contact, combined clinical details, and partner details
- Identity is always expanded; Clinical and Partner are collapsed by default and open from accessible chevron headers
- Text, multiline, phone, numeric, native date, and segmented-choice controls match each field's data type
- Only first and last name are required; all other nullable fields start unset and selected choices can be cleared
- Date of birth and manual age are mutually exclusive, with age used only when the birth date is unknown
- Client create/edit forms exclude pregnancy dates, delivery method, tear degree, gravida, and parity. Dates and delivery
  details belong to the pregnancy form; G/P is derived from recorded pregnancy history.
- New clients are active by default; care status is changed later from the client record rather than during creation
- Save updates only non-archived records, writes cleared optional fields as `NULL`, refreshes `updated_at`, and pops back
  so Client Detail reloads
- Cancel, header back, Android back, and iOS navigation gestures protect dirty forms with a discard confirmation
- An edit-only, single-row Delete Client action archives after confirmation by assigning the same timestamp to `deleted_at` and
  `updated_at`. Related pregnancy and note rows remain stored, unsaved edits are not saved, and navigation returns to Clients.
- Validation and database failures retain entered values; successful edits and archives show app-wide toasts

The same form is used for **Add Client** (reached from the client list header), with optional fields unset and active care
enabled. It is presented in a tall, route-backed Gorhom bottom sheet that slides up over the dimmed client list, leaves
context above its rounded top edge and along both sides, and can be pulled down to dismiss. When values have been entered,
pull-down, backdrop press, Cancel, and the platform back action keep the sheet in place and present the discard
confirmation. The sheet has no stack header; its opening copy provides the page title. Saving inserts the client into the
local database, shows a success toast, dismisses the sheet, and refreshes the alphabetically sorted client list. Validation and database errors
leave the entered values in place so they can be corrected or retried. App-wide toast notifications surface both error
types above the current screen, while invalid fields also retain their inline guidance. On Android, focusing any text,
phone, numeric, or multiline field automatically scrolls it above the software keyboard and keeps it visible while the
user types.

For bottom-sheet routes, render reusable feature content inside the shared `SlideUpScreen` route surface and use
`useSlideUpScreen` for guarded or immediate dismissal. Feature content, such as a form, should not own the modal material
or manipulate router history itself. See [`BOTTOM_SHEETS.md`](BOTTOM_SHEETS.md) for the implementation pattern.

---

### Tools Screen

A scrollable list of clinical calculator tools. Each tool row opens in a **bottom sheet modal**.

#### Tool: LMP / GA / EDD Calculator

Calculates any one value from any other single input. All three values are displayed together once a calculation is made.

| Input                       | Derivation                             |
| --------------------------- | -------------------------------------- |
| LMP (Last Menstrual Period) | EDD = LMP + 280 days; GA = today − LMP |
| Gestational Age             | LMP = today − GA; EDD = LMP + 280 days |
| EDD (Estimated Due Date)    | LMP = EDD − 280 days; GA = today − LMP |

Display format for GA: `X weeks, Y days`.

Additional tools may be added here over time. Each tool is a self-contained modal.

---

### Calendar Screen

A full-screen, vertically scrolling calendar. Scrolling is continuous — no month pagination.

- **Always opens at today's date**
- Each day cell shows event indicators for:
  - Upcoming EDDs (prenatal clients)
  - Past delivery dates (postpartum clients)
- Tapping a date opens a **modal** listing all events on that day, with each event linking to the relevant client's detail sheet

---

### Statistics Screen

Displays aggregated, read-only stats derived from the local SQLite database. Intended to be informative and a little fun for the midwife.

Examples of stats (exact set to be defined):

- Total clients seen
- Total babies delivered
- Most recent delivery
- Oldest child on record
- Breakdown by delivery method (SVD / AVD / C-Section)
- Breakdown by feeding type
- GBS+ rate

A **gear icon** in the Statistics screen header links to the Settings page.

---

### Settings Screen

Pushed as a stack screen from the Statistics screen gear icon.

| Setting      | Description                                                                               |
| ------------ | ----------------------------------------------------------------------------------------- |
| App Lock     | Toggle biometric/PIN lock on/off; the manual Lock button is disabled when App Lock is off |
| Accent Color | Color picker to select the app's primary accent color                                     |
| Theme        | Light / Dark mode toggle                                                                  |
| Mailing List | Enter or update email address for app update notifications                                |
| Onboarding   | Button to re-view the onboarding flow                                                     |

---

## Data Model Summary

See `SCHEMA.md` for the full SQL schema.

---

## Design Reference

See `STYLES.md` for the full visual spec.

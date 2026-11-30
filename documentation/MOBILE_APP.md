# Mobile app specification

Midwives and doulas can manage client records offline without an account. The product targets portrait Android and iOS phones.

## Entry and navigation

On first launch, swipe or continue through Welcome, feature highlights and lock selection. Complete key setup before entering Clients, the default tab. The [route tree](../apps/mobile/app/) contains onboarding, the lock route and the application stack. Keep the tabs group for Tools, Clients, Calendar and Statistics. Push detail, edit and settings routes outside that group. Settings opens from the Statistics header. See [lock behavior](MOBILE/LOCKING.md).

## Clients

- Show All Clients, Prenatal, Postpartum and Out of Care as swipeable pages, each with its own scroll position. Sort by last name and show alphabetical sections at ten visible clients. Search matches client, partner and non-archived pregnancy names. Offer Retry if a query or row validation fails, including for related records.
- Each row shows last name first, care status, G/P and available clinical details (GBS, blood type, EDD or delivery date and days postpartum). Use the [shared summary rules](SCHEMA.md).
- Add Client opens a sheet. Edit opens a full-screen form above Client Detail. Both require first and last names. Identity starts expanded, Clinical and Partner collapsed. Nullable choices can be cleared. Birth date and manual age are mutually exclusive. New clients start in care.
- Add Client accepts total pregnancies (G) and deliveries (P) in the Clinical section. Saving creates editable pregnancy records. Client Detail and Edit show read-only totals. Tapping the totals shows a toast. Tap it to open the same client’s Pregnancies tab. With unsaved edits, the toast only explains where to change the totals.
- Client Detail opens in a sheet and refreshes on focus. Its Client tab groups identity, clinical, partner and status details. Confirm moving out of care. Returning to care is immediate. Disable the switch during persistence and retain the stored value on failure.
- Confirm client archival, discard pending edits and return to Clients. For all forms, guard unsaved changes on exit, retain drafts on failure and prevent duplicate submissions. Show mutation feedback and refresh the originating view on success.

## Pregnancies and notes

Preserve the selected detail tab after creating, editing or archiving a record. Load pregnancies on first selection, reuse them between tab switches and refresh stale data on return. Show loading, empty and recoverable error states in place.

- **Pregnancies.** Show newest first. Highlight the documented current pregnancy and label closed records Completed. Show Status unconfirmed for count-only pregnancies without a reported delivery. Use “Completed, outcome unknown” on the pregnancy form to close a record without assigning a delivery or loss. An unnamed entry is a “Pregnancy record”. Always show creation time and outcome, using “Not specified” for an unknown outcome. Label the event date Birth date, Loss date or Event date as appropriate. Show age in calendar days only for a live birth with an event date.
- **Pregnancy form.** Allow blank records. Estimated and actual delivery dates, delivery method, tear degree and baby details belong here. Event and actual delivery dates cannot be in the future. Enter gestational age in whole weeks plus 0–6 days. Weight entry opens in grams and can switch to pounds/ounces while preserving the canonical weight. Accept non-negative values and fewer than 16 ounces. Keep zero distinct from a cleared value. Display ounces to one decimal place, carrying a rounded 16 into pounds.
- **Notes.** Require content, allow an optional title and show newest first with creation time and up to eight lines of preview. Open a full-screen form for creation or editing. Confirm soft deletion for notes and pregnancies.

## Settings

Settings currently offers device lock, manual Lock and a theme toggle. Planned options include persistent appearance, accent color, mailing-list email and onboarding replay.

## Planned screens

The tabs below currently contain placeholders. Their intended behavior follows.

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

### Calendar Screen

A full-screen, vertically scrolling calendar. Scrolling is continuous — no month pagination.

- **Always opens at today's date**
- Each day cell shows event indicators for:
  - Upcoming EDDs (prenatal clients)
  - Past delivery dates (postpartum clients)
- Tapping a date opens a **modal** listing all events on that day, with each event linking to the relevant client's detail sheet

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

# Mobile app specification

Midwives and doulas can manage client records offline without an account. The product targets portrait Android and iOS phones.

## Entry and navigation

On first launch, swipe or continue through Welcome, feature highlights and lock selection. Complete key setup before entering Clients, the default tab. The [route tree](../apps/mobile/app/) contains onboarding, the lock route and the application stack. Keep the tabs group for Tools, Clients, Calendar and Statistics. Push detail, edit and settings routes outside that group. Settings opens from the Statistics header. When the notebook is locked, tap **Unlock notebook** at the bottom of the lock screen to authenticate. See [lock behavior](MOBILE/LOCKING.md).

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

Settings groups preferences under Appearance, Security and Help & about. Appearance shows the current Light or Dark selection. Security explains device authentication availability. When app lock is enabled, a Lock now button with a padlock icon appears at the bottom of Settings. In Help & about, **Review onboarding** replays all three pages and shows the saved lock choice. Tap **Done** to return to Settings. This section also opens a support email draft, the support page, privacy policy, product website and developer website. Planned options include persistent appearance, accent color and mailing-list email.

## Tools

At launch, Tools opens directly into **Pregnancy dating**. The shared page header shows the local reference date above the title. The three modes share an input area, and Results fills the remaining space. The screen scrolls only when the content exceeds the available height. Under “What do you know?”, choose Due date (the default), Last period, or Gestational age. Only the selected input is editable. Switching inputs carries over the calculated value when available. Each derived value appears in its own read-only result card below the input. The gestational age result includes a 0–40 week scale for an ongoing pregnancy.

| Input | Calculation |
| --- | --- |
| Estimated due date (EDD) | LMP is 280 calendar days before EDD. |
| Last menstrual period (LMP) | EDD is 280 calendar days after LMP. |
| Gestational age (GA) | LMP is today's local date minus the entered weeks and days. |

The calculator displays a read-only **Estimated conception date**, estimated as 14 days after LMP. Gestational age counts calendar days from LMP, including after the due date. Before LMP it displays a countdown, so a due date years in the future can be used for planning.

Enter whole, non-negative weeks and 0–6 days. One empty age component counts as zero. An invalid entry stays visible with an inline error and clears derived results. Empty or invalid input leaves the result cards in place with a dash for each unavailable value. Switching tabs keeps the calculation for the current session. The reference date updates at local midnight and when the app returns to the foreground.

## Planned screens

Statistics summarizes the local notebook in a fixed card dashboard.

### Calendar Screen

Calendar opens at today with continuous vertical month scrolling. Swipe horizontally or tap the underlined tab row to switch between Calendar and the chronological Agenda. The underline and label colors follow the horizontal swipe. Both pages scroll vertically. Both views share an In care / All clients filter. Its highlight slides to the selected option. In care is selected by default. Archived records are excluded.

Each client contributes up to one pregnancy result from the pregnancy selected for the client summary. Show actual delivery first, then the recorded birth, loss or event date, then the estimated due date for an open pregnancy. Recorded client birthdays recur annually, with February 29 observed on February 28 in other years.

Screen readers announce empty dates as text and marked dates as buttons with an event count. Tapping a marked day opens its events in a bottom sheet. Tapping an agenda entry opens that event. View client opens Client Detail. View pregnancy opens its Pregnancies tab at the linked record. Returning refreshes the calendar after edits.

### Statistics Screen

The non-scrollable dashboard reads all non-archived clients and pregnancies on focus and when the local day changes.
Total clients seen includes clients out of care. Added this year uses the local year of record creation.
In care uses the Clients tab's prenatal and postpartum rules. Due within 30 days includes active clients whose
current pregnancy is due today through day 29, and shows the earliest date in the window.

Birth statistics use individually documented pregnancies marked Live birth or Delivery, outcome unknown across
all years. Average from due date averages actual minus estimated delivery in calendar days and rounds once.
The on-date count uses exact date matches. Median birth weight uses the available weights in grams.
Delivery method and recorded sex use themed donut charts, with a Method / Sex selector on narrow displays.
Short screens and enlarged text can separate Overview and Charts to keep all values reachable without scrolling.
Percentages use known values for each field. Each chart reports its unknown or unrecorded count separately.

A **gear icon** in the Statistics screen header links to the Settings page.

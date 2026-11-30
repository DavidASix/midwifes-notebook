# Local data model

The [Drizzle schema](../apps/mobile/src/db/schema/) defines columns, constraints and row validators for clients, pregnancies and notes. For schema changes, run `pnpm --filter @midwifes-notebook/mobile db:generate`. This also regenerates the static SQL imports that Metro needs. Database initialization applies the [bundled migrations](../apps/mobile/drizzle/migrations.js).

## Record lifecycle

- Store calendar dates as `YYYY-MM-DD` and timestamps as UTC ISO strings. Clear optional fields to SQL NULL. Use manual client age only when date of birth is unknown.
- Exclude archived records from reads and updates. Scope child mutations to both parent and child IDs. Set `updated_at` on edits and use the same timestamp for `updated_at` and `deleted_at` on archive. Archiving a client preserves related records.
- A pregnancy has optional delivery details and room for one baby's details. Event date can represent birth, loss or an unspecified event. It is independently editable from actual delivery date. Store weight in whole grams and gestational age in total days.

## Client summaries

[withPregnancySummary](../apps/mobile/src/lib/client-pregnancies.ts) uses non-archived records. Gravida counts pregnancies. Parity counts records with an actual delivery date or an outcome of live birth, stillbirth or delivery with unknown outcome. An empty history yields G0P0.

Pregnancies entered through client G/P totals have `from_counts` set. They contribute to G/P immediately. Changing an individual pregnancy clears this flag and includes the record in clinical summary selection. Count-only entries without a reported delivery retain an unconfirmed status. A recorded outcome, event date or actual delivery date closes a pregnancy.

For each individually documented pregnancy, choose the first available date in this order — actual delivery, event, estimated delivery, creation. The newest such date supplies the client summary, with ties broken by creation timestamp then ID, newest first. The selected documented record shows a Current pregnancy badge when it is open and has an estimated delivery date. Other open documented records show Status unconfirmed. Inactive clients are Out of Care. Active clients are Postpartum if the selected pregnancy has an actual delivery date and Prenatal otherwise.

The [pregnancy migration](../apps/mobile/drizzle/0004_pregnancies.sql) preserves legacy IDs and archival state. It transfers client delivery details to a matching pregnancy or creates a separate record for unmatched details. Legacy G/P counters supply no inferred history.

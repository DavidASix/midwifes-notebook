# Database Schema

Local SQLite database managed via `@op-engineering/op-sqlite` (SQLCipher) and Drizzle ORM. All schema changes are handled through Drizzle migrations run on app startup.

---

## Table: `clients`

Primary record for each client. Partner details are embedded as prefixed columns. Client **status** is derived at query time — not stored — using `clients.is_active` and the latest non-archived pregnancy’s `actual_delivery_date`:

| Condition                                              | Derived Status |
| ------------------------------------------------------ | -------------- |
| `is_active = 0`                                        | Out of Care    |
| `is_active = 1` AND `actual_delivery_date IS NULL`     | Prenatal       |
| `is_active = 1` AND `actual_delivery_date IS NOT NULL` | Postpartum     |

```sql
CREATE TABLE clients (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Name
  first_name              TEXT NOT NULL,
  last_name               TEXT NOT NULL,
  middle_name             TEXT,
  preferred_name          TEXT,

  -- Contact
  address                 TEXT,
  primary_phone           TEXT,

  -- Identity
  date_of_birth           TEXT,                          -- ISO 8601 (YYYY-MM-DD); nullable if unknown
  age                     INTEGER,                       -- Only populated when date_of_birth is unavailable

  -- Clinical
  blood_type              TEXT CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  rh_status               TEXT CHECK (rh_status IN ('+','-')),
  gbs_status              TEXT CHECK (gbs_status IN ('+','-')),
  risk_factors            TEXT,                          -- Free text

  -- Partner
  partner_name            TEXT,
  partner_relationship    TEXT,
  partner_phone           TEXT,                          -- Emergency contact number
  partner_blood_type      TEXT CHECK (partner_blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),

  -- Status
  is_active               INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),

  -- Timestamps
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at              TEXT                           -- Soft delete; NULL = not deleted
);
```

---

## Table: `pregnancies`

Zero or more pregnancy records per client. Each row represents one pregnancy with optional details for a single baby.
Twins and other multiple births are not supported yet, but may be supported in future. A record may describe an ongoing
pregnancy, live birth, miscarriage, stillbirth, or an unspecified outcome. **Age in days** is derived only for a live birth with an `event_date`; loss and unspecified outcomes never show
an age.

```sql
CREATE TABLE pregnancies (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id               INTEGER NOT NULL REFERENCES clients (id),

  -- Pregnancy and delivery
  estimated_delivery_date TEXT,                          -- ISO 8601
  actual_delivery_date    TEXT,                          -- ISO 8601; NULL until recorded
  delivery_method         TEXT CHECK (delivery_method IN ('SVD','AVD','C-Section')),
  tear_degree             INTEGER CHECK (tear_degree IN (1, 2, 3, 4)),

  -- Baby identity
  name                    TEXT,
  sex                     TEXT CHECK (sex IN ('male', 'female', 'unknown')),
  event_date              TEXT,                          -- ISO 8601; birth, loss, or neutral event date

  -- Birth details
  birth_weight_grams      INTEGER,                       -- Stored in grams; lbs/oz displayed by the app
  gestational_age_days    INTEGER,                       -- Total days; weeks derived by the app (÷ 7)

  -- Clinical
  blood_type              TEXT CHECK (blood_type IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  feeding_type            TEXT CHECK (feeding_type IN ('breast_milk', 'formula', 'combination')),
  risk_factors            TEXT,                          -- Free text
  outcome                 TEXT CHECK (outcome IN ('live_birth','miscarriage','stillbirth')),

  -- Timestamps
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at              TEXT
);
```

`birth_weight_grams` and `gestational_age_days` have `CHECK (value >= 0)` constraints. Pregnancy fields other than
`client_id` and the standard timestamps are independently nullable. The app validates rows at the SQLite boundary and
accepts only valid, non-future ISO event dates, allowed enum values, and whole non-negative stored numeric values. Blank
strings and cleared selections are normalized to SQL `NULL`.

Gestational age is edited as non-negative whole weeks plus 0–6 days and converted to total days for storage. Weight is
stored as the nearest whole gram; the form can enter it in grams or pounds/ounces without persisting the selected unit.
Pounds/ounces display uses ounces to one decimal place and carries a rounded 16.0 ounces into the next pound.


Gravida and parity are derived from non-archived pregnancy records, not stored or edited on clients. Gravida counts all
such records; parity counts records with an actual delivery date or a live-birth/stillbirth outcome. These are counts of
recorded history only. No records means G0P0; no history is inferred from legacy counters.

Client list/detail delivery summaries select the latest pregnancy by its actual delivery date, falling back to event
date, estimated delivery date, then creation date. Recorded events take precedence over their earlier estimates.
Ties use creation timestamp and ID, newest first. An active client with no
pregnancy or no actual delivery date on that selected pregnancy keeps the existing Prenatal fallback. An inactive client
is always Out of Care. `event_date` retains its birth/loss/neutral meaning; it is independently editable from the pregnancy’s
actual delivery date.

The `0004_pregnancies` migration preserves existing baby IDs and details as pregnancy records. It transfers client delivery
fields to a matching event (or an undated, unspecified pregnancy); unmatched client delivery details become a separate
pregnancy without inventing an outcome. Legacy counters are dropped. Archived records remain archived. The migration is
included in the startup manifest; generating it does not apply it to a device.

---

## Table: `notes`

Many notes belong to one client.

```sql
CREATE TABLE notes (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id               INTEGER NOT NULL REFERENCES clients (id),

  title                   TEXT,
  content                 TEXT NOT NULL,

  -- Timestamps
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at              TEXT
);
```

---

## Table: `settings`

Entity-Attribute-Value table for app-wide settings. The `value_type` column tells the app how to cast the stored text value.

```sql
CREATE TABLE settings (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  key                     TEXT NOT NULL UNIQUE,
  value                   TEXT,
  value_type              TEXT NOT NULL DEFAULT 'string'
                            CHECK (value_type IN ('string', 'integer', 'boolean', 'json'))
);
```

---

## Notes

- All dates are stored as **ISO 8601 text** (`YYYY-MM-DD` or `YYYY-MM-DDTHH:MM:SS.sssZ`). SQLite has no native date type; text ISO 8601 sorts correctly and is compatible with Drizzle's date helpers.
- `deleted_at` soft deletes are used on `clients`, `pregnancies`, and `notes`. Normal list, detail, and edit queries filter
  `WHERE deleted_at IS NULL` by default.
- Existing client mutations explicitly set `updated_at` to the current ISO timestamp. Archiving sets `deleted_at` and
  `updated_at` to the same timestamp without deleting related pregnancy or note rows. Permanent deletion and restore UI are
  outside the current lifecycle.
- Client mutations target `WHERE id = ? AND deleted_at IS NULL`; returned rows are runtime-validated before success.
  Cleared nullable edit fields are written as SQL `NULL`.
- `birth_weight_grams` is the single source of truth for weight. The UI layer handles conversion to lb/oz for entry and display.
- `age` on `clients` is only populated when `date_of_birth` is unknown; otherwise it is always `NULL` and age is derived from `date_of_birth`.

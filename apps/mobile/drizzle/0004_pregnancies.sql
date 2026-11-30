-- Defer checks while rebuilding clients within the migration transaction.
PRAGMA defer_foreign_keys=ON;
--> statement-breakpoint
CREATE TABLE `pregnancies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`client_id` integer NOT NULL,
	`estimated_delivery_date` text,
	`actual_delivery_date` text,
	`delivery_method` text,
	`tear_degree` integer,
	`name` text,
	`sex` text,
	`event_date` text,
	`birth_weight_grams` integer,
	`gestational_age_days` integer,
	`blood_type` text,
	`feeding_type` text,
	`risk_factors` text,
	`outcome` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "pregnancies_delivery_method_check" CHECK("pregnancies"."delivery_method" IN ('SVD', 'AVD', 'C-Section')),
	CONSTRAINT "pregnancies_tear_degree_check" CHECK("pregnancies"."tear_degree" IN (1, 2, 3, 4)),
	CONSTRAINT "pregnancies_sex_check" CHECK("pregnancies"."sex" IN ('male', 'female', 'unknown')),
	CONSTRAINT "pregnancies_blood_type_check" CHECK("pregnancies"."blood_type" IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
	CONSTRAINT "pregnancies_feeding_type_check" CHECK("pregnancies"."feeding_type" IN ('breast_milk', 'formula', 'combination')),
	CONSTRAINT "pregnancies_outcome_check" CHECK("pregnancies"."outcome" IN ('live_birth', 'miscarriage', 'stillbirth')),
	CONSTRAINT "pregnancies_birth_weight_check" CHECK("pregnancies"."birth_weight_grams" >= 0),
	CONSTRAINT "pregnancies_gestational_age_check" CHECK("pregnancies"."gestational_age_days" >= 0)
);
--> statement-breakpoint
-- Preserve existing IDs, individual details, timestamps, and archival state.
INSERT INTO pregnancies (id, client_id, name, sex, event_date, birth_weight_grams,
  gestational_age_days, blood_type, feeding_type, risk_factors, outcome,
  actual_delivery_date, created_at, updated_at, deleted_at)
SELECT id, client_id, name, sex, event_date, birth_weight_grams,
  gestational_age_days, blood_type, feeding_type, risk_factors, outcome,
  CASE WHEN outcome IN ('live_birth', 'stillbirth') THEN event_date END,
  created_at, updated_at, deleted_at FROM babies;
--> statement-breakpoint
-- Transfer client details to a matching event, or an undated ongoing pregnancy.
CREATE TEMP TABLE client_pregnancy_transfer AS
SELECT c.id AS client_id, (
  SELECT p.id FROM pregnancies p WHERE p.client_id = c.id
    AND p.deleted_at IS NULL
    AND ((c.actual_delivery_date IS NOT NULL AND p.event_date = c.actual_delivery_date)
      OR (c.actual_delivery_date IS NULL AND p.event_date IS NULL AND p.outcome IS NULL))
  ORDER BY p.created_at DESC, p.id DESC LIMIT 1
) AS pregnancy_id FROM clients c
WHERE c.estimated_delivery_date IS NOT NULL OR c.actual_delivery_date IS NOT NULL
  OR c.delivery_method IS NOT NULL OR c.tear_degree IS NOT NULL;
--> statement-breakpoint
UPDATE pregnancies SET
  estimated_delivery_date = (SELECT c.estimated_delivery_date FROM clients c WHERE c.id = pregnancies.client_id),
  actual_delivery_date = (SELECT c.actual_delivery_date FROM clients c WHERE c.id = pregnancies.client_id),
  delivery_method = (SELECT c.delivery_method FROM clients c WHERE c.id = pregnancies.client_id),
  tear_degree = (SELECT c.tear_degree FROM clients c WHERE c.id = pregnancies.client_id)
WHERE id IN (SELECT pregnancy_id FROM client_pregnancy_transfer WHERE pregnancy_id IS NOT NULL);
--> statement-breakpoint
-- Preserve unmatched delivery information without guessing which historical baby it describes.
INSERT INTO pregnancies (client_id, estimated_delivery_date, actual_delivery_date,
  delivery_method, tear_degree, created_at, updated_at, deleted_at)
SELECT c.id, c.estimated_delivery_date, c.actual_delivery_date,
  c.delivery_method, c.tear_degree, c.created_at, c.updated_at, c.deleted_at
FROM clients c JOIN client_pregnancy_transfer t ON t.client_id = c.id
WHERE t.pregnancy_id IS NULL;
--> statement-breakpoint
DROP TABLE client_pregnancy_transfer;
--> statement-breakpoint
DROP TABLE babies;
--> statement-breakpoint
-- Counters are removed without inventing pregnancy histories from legacy gravida/parity.
CREATE TABLE `__new_clients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`middle_name` text,
	`preferred_name` text,
	`address` text,
	`primary_phone` text,
	`date_of_birth` text,
	`age` integer,
	`blood_type` text,
	`rh_status` text,
	`gbs_status` text,
	`risk_factors` text,
	`partner_name` text,
	`partner_relationship` text,
	`partner_phone` text,
	`partner_blood_type` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`deleted_at` text,
	CONSTRAINT "clients_blood_type_check" CHECK("__new_clients"."blood_type" IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
	CONSTRAINT "clients_rh_status_check" CHECK("__new_clients"."rh_status" IN ('+', '-')),
	CONSTRAINT "clients_gbs_status_check" CHECK("__new_clients"."gbs_status" IN ('+', '-')),
	CONSTRAINT "clients_partner_blood_type_check" CHECK("__new_clients"."partner_blood_type" IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
	CONSTRAINT "clients_is_active_check" CHECK("__new_clients"."is_active" IN (0, 1))
);
--> statement-breakpoint
INSERT INTO `__new_clients`("id", "first_name", "last_name", "middle_name", "preferred_name", "address", "primary_phone", "date_of_birth", "age", "blood_type", "rh_status", "gbs_status", "risk_factors", "partner_name", "partner_relationship", "partner_phone", "partner_blood_type", "is_active", "created_at", "updated_at", "deleted_at") SELECT "id", "first_name", "last_name", "middle_name", "preferred_name", "address", "primary_phone", "date_of_birth", "age", "blood_type", "rh_status", "gbs_status", "risk_factors", "partner_name", "partner_relationship", "partner_phone", "partner_blood_type", "is_active", "created_at", "updated_at", "deleted_at" FROM `clients`;--> statement-breakpoint
DROP TABLE `clients`;--> statement-breakpoint
ALTER TABLE `__new_clients` RENAME TO `clients`;
